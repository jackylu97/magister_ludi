import { useCardEffectFixtures } from './cardEffectFixtures';
import { useEngineEffectFixtures } from './statecraftEffectFixtures';
/**
 * Statecraft: the ladder, the commands, and every hook family end to end.
 *
 * Three concerns, deliberately in one file because they are one system and the
 * interesting failures are between them: a command matrix (every refusal
 * byte-identical), the draft's determinism (same seed and log ⇒ same offers),
 * and **one card per hook family carried all the way to the ledger it touches**
 * — which is the claim the whole vocabulary rests on and the only kind of test
 * that can catch a hook that was declared and never read.
 */

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { dispatch, restoreState, snapshotState } from "../../src/sim/game";
import type { Command } from "../../src/sim/commands";
import {
  buildingProductionCost,
  growthThreshold,
  ownedTiles,
  refreshCityDerived,
  settleGrowthWindfall,
  settleProduction,
  tilePurchasePrice,
  unitProductionCost,
} from "../../src/sim/cities";
import {
  cityContext,
  explainTileYield,
  foldTile,
  foldTileLines,
  yieldContextFor,
} from "../../src/sim/yields/hex";
import {
  cityYieldPercents,
  explainCity,
  foldCity,
  foldCityStages,
  productionModifiers,
} from "../../src/sim/yields/town";
import {
  explainEmpireCardYields,
  foldEmpireRates,
} from "../../src/sim/yields/empire";
import {
  RESOURCE_IDS,
  resourceDef,
} from "../../src/sim/resourceData";

import {
  previewCombat,
} from "../../src/sim/combat";
import {
  type BuildingId,
  BUILDING_IDS,
  isBuildingId,
  buildingDef,
} from "../../src/sim/buildingData";
import {
  chopFeatureAt,
  pillageAt,
} from "../../src/sim/improvements";
import { nearestTarget } from "../../src/sim/barbarians";
import { settleDiscovery } from "../../src/sim/discoveries";
import { RULES } from "../../src/sim/rulesData";
import { recomputeVisibility, sightSources } from "../../src/sim/visibility";
import {
  authorityOf,
  explainAuthority,
  explainHappiness,
  foldMeter,
  happinessOf,
} from "../../src/sim/meters";
import {
  type PlayerStatecraft,
  cardActionRule,
  explainCardEmpireYields,
  explainCardPercentYields,
  cardTileLines,
  tileConditionHolds,
  tileConditionReadsFold,
  cardBehaviorRule,
  cardCityStat,
  cityScopeAdmits,
  explainCardCityYields,
  cardProduction,
  cardYieldConversions,
  cardFoundingRider,
  foldCardYields,
  cardOfferRule,
  cardUnitStat,
  cardRenownLines,
  cardAuthority,
  cardCityCostRows,
  countOf,
  describeBuildingRow,
  describeCard,
  describeEffects,
  markBuildingKinds,
  keywordMark,
  draftCost,
  drawOrderOffer,
  filledOrderSlots,
  liveEffects,
  deckPoolOf,
  eligibleFor,
  orderAtSlotPosition,
  payWindfallGrants,
  newPlayerStatecraft,
  orderChoiceError,
  planDraft,
  rarityDrawWeight,
  runPeriodicBoons,
  sealRemaining,
  sealTurnsFor,
  slotTypesOf,
  runStatecraft,
  settleCultureWindfall,
  slotOrderError,
  statecraftBlocker,
  cardExtraChairs,
  stripRefs,
  cityScopeWords,
  tileConditionWords,
  unslotOrderError,
  windfallPayout,
} from "../../src/sim/statecraft";
import {
  type CardEffect,
  type CardEffectKind,
  type CardWindfallRiderEffect,
  type CityScope,
  type GovernmentId,
  type TileCondition,
  type OrderId,
  DOCTRINE_IDS,
  GOVERNMENT_IDS,
  GOVERNMENT_TIERS,
  ORDER_IDS,
  STARTING_GOVERNMENT,
  STATECRAFT,
  cardDef,
  doctrineDef,
  governmentDef,
  governmentsAtTier,
  orderDef,
  orderKeyword,
  poolDoctrines,
  scalerShape,
  slotLayout,
} from "../../src/sim/statecraftData";
// The decks rework's readings (D1a), beside the table they read.
import {
  BANDS,
  DECK_IDS,
  LAST_BAND,
  TIER_LADDER,
  bandTierAt,
  chairsAtTier,
  orderFitsSlot,
  ordersForDecks,
  slotCount,
} from "../../src/sim/statecraftData";
// Typed chairs (batch C2): the four-type mixes. The rules themselves are
// pinned in `typedChairs.test.ts`.
import {
  CHAIR_TYPES,
  slotSpread,
} from "../../src/sim/statecraftData";
import { type Tile, getTileAt, neighborTiles, tileHex } from "../../src/sim/map";
import { isPassable } from "../../src/sim/pathfind";

import { closeWar, openWar } from "../../src/sim/wars";

import { foundCityAt } from "../../src/sim/cities";
import { explainCardBuildingYields } from "../../src/sim/yields/town";

import {
  GREAT_PERSON_IDS,
  greatPersonDef,
} from "../../src/sim/greatPeopleData";
import {
  ALL_BELIEF_IDS,
  RITE_IDS,
  beliefDef,
  riteDef,
} from "../../src/sim/religionData";
import {
  explainUnitUpkeepRebate,
  unitUpkeepTotal,
} from "../../src/sim/upkeep";
import { explainPurchaseCost } from "../../src/sim/purchase";
import { buildError } from "../../src/sim/tech";
import { TECH_IDS, techDef } from "../../src/sim/techData";
import {
  explainEmpireGold,
  explainRouteSlots,
  explainRouteYieldBetween,
  foldRouteYield,
} from "../../src/sim/trade";
import {
  SCHEMA_VERSION,
  type City,
  type GameState,
  bumpRevision,
  createUnit,
  playerById,
} from "../../src/sim/state";
import {
  explainCityRenown,
  explainRenown,
  foldRenown,
} from "../../src/sim/renown";

import { fullMovement } from "../../src/sim/units";
// Batch E4b: two of the rows are facts about movement, and both are read where
// the walk reads them — the price in `stepCost`, the blessing in the walk.

import { sightOf } from "../../src/sim/visibility";

// --- harness ----------------------------------------------------------------

/** Puts a card in the collection, as a draft would have. Test scaffolding only. */
function grant(sc: PlayerStatecraft, id: OrderId): void {
  if (!sc.orders.includes(id)) sc.orders.push(id);
}

/**
 * Slots a card, growing the spread if the government has no room — the tests
 * below are about what a card *does*, not about whether a chiefdom had a spare
 * economic slot, and every slot rule has its own test above.
 */
function slot(state: GameState, playerId: number, id: OrderId): void {
  const sc = playerById(state, playerId)!.statecraft;
  grant(sc, id);
  sc.slots.push({ card: id, sealedUntil: state.turn });
  // **The bench announces itself** (batch E3a): a slotted card is the third
  // source of `liveEffects`, every reading in the game is remembered on
  // `GameState.revision`, and a hand that moves the board moves the counter
  // exactly as `applyCommand` does. See `test/sim/benches.test.ts`.
  bumpRevision(state);
}

/** A city for a player, on the tile their first unit is standing on. */
import {
  found,
  game,
  keepTheRites,
  stockStandardDecks,
  typeRowsByOldOffice,
} from "./statecraftHelpers";
import { createGame } from './newGameHelpers';

/**
 * **The shelf, stocked for the file** (the decks rework, D1a): every
 * pre-rework Order and Doctrine row is `retired: true` and D1b's rows do not
 * exist yet, so every draft in this file would be an exhausted hand that
 * charges nothing — and every loop that drafts toward a rung would never
 * arrive. `stockStandardDecks` un-retires sixty rows of the table into the six
 * decks for the file's lifetime (`statecraftHelpers.ts` says how), and the
 * restore runs after the last test because the module graph outlives the
 * file. A seat under nobody holds all six decks, so the bench seats draw the
 * whole stocked shelf. Tests about a *specific* retired row read the row and
 * `ordersForDecks`, never the pool of a government — there is no such pool.
 */
let restoreShelf: () => void = () => {};
/**
 * **And each pre-rework row typed by its old office** (batch C2), so the count
 * shapes below still read a card's own type: the rows are unsorted in the game
 * and would otherwise count as the chair they sit in. See `typeRowsByOldOffice`.
 */
let restoreTypes: () => void = () => {};
beforeAll(() => {
  restoreShelf = stockStandardDecks();
  restoreTypes = typeRowsByOldOffice();
});
afterAll(() => {
  restoreTypes();
  restoreShelf();
});

// --- the table --------------------------------------------------------------

describe("the card table", () => {
  it("names every card once, across all three classes", () => {
    const all = [...GOVERNMENT_IDS, ...DOCTRINE_IDS, ...ORDER_IDS];
    expect(new Set(all).size).toBe(all.length);
  });

  it("opens on the one tier-0 government, and offers a fixed triple at each other tier", () => {
    expect(governmentDef(STARTING_GOVERNMENT).tier).toBe(0);
    expect(
      GOVERNMENT_IDS.filter((id) => governmentDef(id).tier === 0),
    ).toHaveLength(1);
    // Entry XV: a fixed triple at each rung. Read off the rows, so a fourth
    // government at a tier is a data decision and this notices.
    //
    // The rungs were 3/7/15 until the pacing retune of 2026-08-27 (user: "I got
    // to tier 7 on turn 29, not even age 2 yet"). The *ratified* ladder is
    // 4/10/18/29/38 and is written down whole in `STATECRAFT.tierLadder`; this
    // list is the live half — the rungs a triple actually exists for — so it is
    // its first three, and Gov IV's rows will extend it by themselves.
    // Gov IV and Gov V were written on 2026-08-28, so the live ladder was the
    // whole ratified one until batch C2 retired the tier-38 three (the user,
    // 2026-10-16: *"just leave the last tier as unimplemented"*). Their rows
    // stay for the Compendium, and nobody is offered them. The tier-29 three
    // moved to 26 on 2026-10-17 (docs/flags.md (ddddddd)).
    expect(GOVERNMENT_TIERS).toEqual([4, 10, 18, 26]);
    expect(governmentsAtTier(38)).toEqual([]);
    // `tierLadder` is the ladder of bands and chairs: one rung per band, at
    // the government tiers since the user's ruling of 2026-10-17 (the next
    // test pins the two together).
    expect(TIER_LADDER.map((rung) => rung.drafts)).toEqual([0, 4, 10, 18, 26, 34]);
    for (const tier of GOVERNMENT_TIERS) {
      expect(governmentsAtTier(tier), `tier ${tier}`).toHaveLength(3);
    }
  });

  it("opens each Order tier at the draft count where its government is offered", () => {
    // The user's ruling of 2026-10-17 (`docs/flags.md` (ccccccc)): "the
    // government change at draft 10 should upgrade the pool from tier 1 to
    // tier 2". From schema 119 to 148 the ladder held only the rungs where the
    // chair count rises, so the tier-10 governments had no rung and every Order
    // tier from Tier II up opened one government tier late. The rungs above the
    // Chiefdom are the government tiers, one per band, and this test holds the
    // two lists together.
    expect(TIER_LADDER).toHaveLength(BANDS.length);
    expect(TIER_LADDER[0]!.drafts).toBe(0);
    expect(TIER_LADDER.slice(1, 5).map((rung) => rung.drafts)).toEqual([...GOVERNMENT_TIERS]);
    GOVERNMENT_TIERS.forEach((tier, index) => {
      // The draft that reaches a government tier opens the next band, and the
      // draft before it does not.
      expect(bandTierAt(tier), `tier ${tier}`).toBe(index + 1);
      expect(bandTierAt(tier - 1), `tier ${tier}`).toBe(index);
    });
    // The retired tier-38 governments are not a rung, so draft 38 opens
    // nothing new: Tier IV, the last band, has been open since tier 29.
    expect(bandTierAt(38)).toBe(LAST_BAND);
    expect(bandTierAt(GOVERNMENT_TIERS[GOVERNMENT_TIERS.length - 1]!)).toBe(4);
    // Every live government's chairs are its tier's rung. Since batch G1 the
    // tier-10 rung has six chairs, one more than the rung below it. The retired
    // Theocracy keeps the five chairs it was written with.
    expect(TIER_LADDER.map((rung) => rung.chairs)).toEqual([3, 5, 6, 8, 11, 11]);
    for (const id of GOVERNMENT_IDS) {
      expect(slotCount(id), id).toBe(chairsAtTier(governmentDef(id).tier));
    }
  });

  it("never shrinks the chairs up the ladder", () => {
    // **Re-cut for the decks rework** (D1a): chairs are the tier's rung —
    // 3 / 4 / 4 / 6 / 9 / 9 — so a tier between two rungs keeps the rung below
    // it and the count is monotone, not strictly so.
    let last = slotLayout(STARTING_GOVERNMENT).length;
    for (const tier of GOVERNMENT_TIERS) {
      for (const id of governmentsAtTier(tier)) {
        expect(slotLayout(id).length, id).toBeGreaterThanOrEqual(last);
      }
      last = Math.min(
        ...governmentsAtTier(tier).map((id) => slotLayout(id).length),
      );
    }
  });

  it("deals each tier's pool from the deck Doctrines alone, and keeps the deferred one out of all of them", () => {
    // **Re-cut for batch C3.** The decks rework (D1a) retired every Doctrine
    // row, and the old rows stay retired, kept for saves and the Compendium.
    // The pools are dealt from the Doctrines in the deck files, each offered
    // at the government tier its sheet tier pairs with. The data holds one so
    // far, The Steppe Confederacy at Tier I, so tier 4's pool is that one card
    // and the later tiers' pools are empty.
    for (const tier of GOVERNMENT_TIERS) {
      for (const id of poolDoctrines(tier)) {
        expect(doctrineDef(id).retired, id).toBeUndefined();
        expect(doctrineDef(id).decks.length, id).toBeGreaterThan(0);
        expect(doctrineDef(id).tier, id).toBe(tier);
      }
      expect(DOCTRINE_IDS.filter((id) => doctrineDef(id).tier === tier).length, `tier ${tier}`)
        .toBeGreaterThanOrEqual(RULES.offers.doctrine);
    }
    // Dominion's four pools, as the user's review of 2026-11-05 leaves them (batch
    // DT1). Filtered to Dominion, because every deck deals Doctrines after DT2 to
    // DT4, and the other decks' rows have tests of their own.
    const dominionPool = (tier: number): string[] =>
      poolDoctrines(tier).filter((id) => doctrineDef(id).decks.includes("dominion"));
    expect(dominionPool(GOVERNMENT_TIERS[0]!)).toEqual([
      "theSteppeConfederacy",
      "theMarianReforms",
      "theSoldiersShare",
      "theCitizenPhalanx",
    ]);
    expect(dominionPool(GOVERNMENT_TIERS[1]!)).toEqual([
      "theConsularRoads",
      "theLawsOfLordShang",
      "centurions",
      "thePlunderEconomy",
    ]);
    expect(dominionPool(GOVERNMENT_TIERS[2]!)).toEqual([
      "theUniversalMonarchy",
      "theStrategoi",
      "combinedArms",
    ]);
    expect(dominionPool(GOVERNMENT_TIERS[3]!)).toEqual([
      "theLandsturm",
      "theFortressEmpire",
      "theScourgeOfGod",
    ]);
    // Religious Mandate awaits religion, a war state and the beads. It sits at
    // tier 0, which is not a live pool, so it can never be dealt.
    const dealt = new Set(
      GOVERNMENT_TIERS.flatMap((tier) => poolDoctrines(tier)),
    );
    for (const id of DOCTRINE_IDS) {
      const def = doctrineDef(id);
      if (def.tier > 0) continue;
      expect(dealt.has(id), id).toBe(false);
      expect(def.deferred, id).toBeDefined();
    }
  });

  it("opens with a chair for every kind of card the shelf can deal", () => {
    // Playtest batch two, 8/27: "chiefdom should include 1 wildcard slot, or
    // make all tier 1 orders non-wildcard". The first option — a starting
    // government that could never play a card its own shelf deals is a draft
    // that hands a seat a dead card.
    // **Re-cut for typed chairs** (batch C2; the user, 2026-10-16: *"lets
    // revert chiefdom yeah"*): the chiefdom was one Military, one Economic and
    // one Wildcard chair. **Batch DS9** (`docs/flags.md` (hhhhhhh) and
    // (jjjjjjj)) made all three Wildcard chairs, and a Wildcard chair takes any
    // card, so no card the shelf deals is ever without a chair at the start.
    const layout = slotLayout(STARTING_GOVERNMENT);
    expect(layout).toEqual(["wildcard", "wildcard", "wildcard"]);
    for (const id of ordersForDecks(DECK_IDS)) {
      expect(layout.some((type) => orderFitsSlot(id, type)), id).toBe(true);
    }
  });

  it("states the twelve governments of batch G1 in the words their rows print", () => {
    // The user's ruling of 2026-11-10 (`docs/flags.md` (hhhhhhh), the spec in
    // `docs/plans/deck-simplification-2026-11-10.md`, "Governments"). Pinned as
    // the describers' sentences, so a row that drifts from its signature fails
    // here as well as in the doc-sync test.
    // Read with the marks taken out: a kind of unit is a link to its page since 2026-11-22.
    const said = (id: GovernmentId): string[] => describeCard(id).map((clause) => stripRefs(clause.text));
    expect(said("warChief")).toEqual([
      "+4 combat strength",
      "killing a unit grants +10 science",
      "killing a unit grants +10 culture",
    ]);
    expect(said("councilOfElders")).toEqual(["+2 food and +1 renown per turn in every city"]);
    expect(said("priestKing")).toEqual(["+1 science, +1 faith in every city"]);
    expect(said("tyranny")).toEqual(["+5 authority capacity", "your units cost 30% less gold in maintenance"]);
    expect(said("republic")).toEqual(["+1 trade route", "+1 culture in every city per 5 citizens there"]);
    expect(said("aristocracy")).toEqual(["+2 science in every city", "+15% renown"]);
    expect(said("imperium")).toEqual([
      "all units: +1 movement",
      "+10% science and +10% culture in every captured city",
    ]);
    expect(said("merchantLeague")).toEqual(["+1 trade route", "trade routes pay +50%"]);
    expect(said("divineMandate")).toEqual([
      "+20% culture and +20% faith in every city containing a wonder",
    ]);
    expect(said("theSultanate")).toEqual(["your seated Military cards are 30% stronger"]);
    expect(said("theEstates")).toEqual(["your seated Economic cards pay 30% more"]);
    expect(said("theCuria")).toEqual(["your seated Civic cards pay 30% more"]);
  });

  it("gives every card a name, a flavour line and at least one effect or a stated deferral", () => {
    for (const id of [...GOVERNMENT_IDS, ...DOCTRINE_IDS, ...ORDER_IDS]) {
      const def = cardDef(id);
      expect(def.name, id).toBeTruthy();
      expect(def.flavor, id).toBeTruthy();
      // The chiefdom is the one signature-less row: it is where a game starts,
      // not a thing a player chose.
      if (id === STARTING_GOVERNMENT) continue;
      // **A retired row is out of this**, and The Auspicious Seal is the reason
      // the clause exists (schema 71): its whole face was a die of the Magister
      // handed over on first slotting, the dice are gone, and the row is kept
      // only so a save that holds it still loads. A withdrawn card has nothing
      // left to say and is not asked to say it.
      if (
        ORDER_IDS.includes(id as never) &&
        orderDef(id as never).retired === true
      )
        continue;
      // An Order whose whole face is a **slot grant** speaks too — a card that
      // says something and carries no `CardEffect` at all. No live row does
      // today; the shape stands for the deck that wants it next.
      const granted = ORDER_IDS.includes(id as never)
        ? (orderDef(id as never).onSlot ?? [])
        : [];
      // A commission (batch C) speaks through its goal and reward.
      const commission = ORDER_IDS.includes(id as never)
        ? orderDef(id as never).commission
        : undefined;
      // A charter speaks through its grant (the Expansionist tended works, the
      // Commerce batch's Planters' Charter and Numidian Cavalry, and The Fast's
      // rite).
      const charter = ORDER_IDS.includes(id as never)
        ? orderDef(id as never).charter
        : undefined;
      // A grant on the draft speaks through the unit it raises (Dominion batch
      // D5's The Sword of State and The Cleruchy).
      const onDraft = ORDER_IDS.includes(id as never)
        ? orderDef(id as never).onDraft
        : undefined;
      const hasSomething =
        def.effects.length > 0 ||
        (def.deferred ?? []).length > 0 ||
        granted.length > 0 ||
        commission !== undefined ||
        charter !== undefined ||
        onDraft !== undefined;
      expect(hasSomething, id).toBe(true);
    }
  });

  it("describes every card in words without leaving a clause silent", () => {
    for (const id of [...GOVERNMENT_IDS, ...DOCTRINE_IDS, ...ORDER_IDS]) {
      const def = cardDef(id);
      const clauses = describeCard(id);
      // One clause per effect at least — `describeEffect` has an arm for every
      // shape in the union and no silent default, so a new shape that nobody
      // wrote words for fails here rather than printing an empty card.
      const speaking = def.effects.filter(
        (effect) =>
          effect.kind !== "pays" ||
          (effect.basis ?? "flat") !== "flat" ||
          Object.keys(effect).length > 2,
      );
      if (speaking.length > 0) expect(clauses.length, id).toBeGreaterThan(0);
      for (const clause of clauses) expect(clause.text, id).toBeTruthy();
    }
  });

  it("reads every effect kind in the union from at least one live card", () => {
    // The register: a shape declared and never used is a shape nobody has
    // tested.
    const used = new Set<CardEffectKind>();
    const walk = (
      effects: readonly { kind: CardEffectKind; then?: unknown }[],
    ): void => {
      for (const effect of effects) {
        used.add(effect.kind);
        const nested = (effect as { then?: { kind: CardEffectKind }[] }).then;
        if (nested) walk(nested);
      }
    };
    for (const id of [...GOVERNMENT_IDS, ...DOCTRINE_IDS, ...ORDER_IDS]) {
      walk(cardDef(id).effects as never);
    }
    const expected: CardEffectKind[] = [
      // Batch E5: `cityYields`, `tileYield`, `empireYields`, `routeYield`,
      // `mirrorYield`, `countScaled`, `yieldConversion` and `rateConversion` were
      // eight names for one idea and are one `pays` shape now. The register asks
      // for the survivor; which (`where`, `basis`) pairs the live table names is
      // its own register, in the test below this one.
      "pays",
      "percentYields",
      "productionBonus",
      "rulePercent",
      "happiness",
      "authority",
      "happinessTierBoost",
      "combatLine",
      "unitStat",
      "windfallRider",
      "foundingRider",
      "offerRider",
      "effectAmplifier",
      // Batch H6: `actionRule`, `behaviorRule`, `cityRule` and `zocRule` were
      // four names for one evaluation and are one `rule` shape now. The register
      // asks for the survivor; the four rules the live table names are still the
      // four rules it named.
      "meterRule",
      "conditionRule",
      "rule",
      "cityStat",
      "metaRule",
      "renown",
      "upkeepRebate",
      // The rebate's twin, built for The Reckless Levy on 2026-09-06: a coin
      // *added* to each soldier's keep, which the give-back vocabulary could not
      // say and the payroll percentage said as a number nobody could read.
      // No longer the marked exception: buildings can be bought (Entry XXIX), so
      // `cardUnlocksBuilding` is read by `isUnlocked` and The Gilded Court
      // really does hand the Gilded Hall over.
      "unlocksBuilding",
      // Batch H3: the four Æra V bead Orders carried `effects: []` and were
      // being dealt paying nothing (`docs/audit/dead-code.md` §1.5). One shape
      // lights all four, and it is in this register the moment it is declared.
      // Batch B1's one new shape: a card handing over a verb the tree teaches.
      // The Muses' Call is the row, `hasAbility` is the reader, and the pin that
      // there is only one reader is in this file's B1 block at the foot.
      // Batch E4b's one new shape: what an empire's law hangs on a piece the
      // moment it wades ashore (Admiralty). A moment in a piece's life that is
      // not its birth, which is the one thing `unitStamp` could not say.
      // Batch L: a town spends a citizen on what the card names (Levy of the
      // Land and the other Expansionist levy cards).
      "levy",
      // Dominion batch D1: units gain experience at the end of a turn (The
      // Drill Grounds, The Regimental Schools, The Tactica).
      "drill",
      // Batch G1's one new shape: the tier-26 governments raise the seated cards
      // of one type (The Sultanate, The Estates, The Curia).
      "cardTypeAmplifier",
    ];
    for (const kind of expected) expect(used.has(kind), kind).toBe(true);
  });

  /**
   * **The register the eight kinds used to be** (batch E5).
   *
   * `pays` is one kind with two dimensions, so "a shape declared and never used
   * is a shape nobody has tested" now has to be asked of the *pairs*: every
   * (`where`, `basis`) the evaluator has an arm for is named here, and every one
   * of them is read off a live row of one of the six tables that carry effects.
   * A pair that stops being written is a pair whose arm is dead code, and this
   * says so — which is exactly what the eight-kind register did before the merge.
   */
  it("reads every (where, basis) pair of the pays shape from a live row", () => {
    const pairs = new Set<string>();
    const walk = (effects: readonly CardEffect[]): void => {
      for (const effect of effects) {
        if (effect.kind === "pays")
          pairs.add(`${effect.where}/${effect.basis ?? "flat"}`);
        const nested = (effect as { then?: CardEffect[] }).then;
        if (nested) walk(nested);
      }
    };
    for (const id of [...GOVERNMENT_IDS, ...DOCTRINE_IDS, ...ORDER_IDS])
      walk(cardDef(id).effects);
    for (const id of ALL_BELIEF_IDS) walk(beliefDef(id).effects);
    for (const id of RITE_IDS) walk(riteDef(id).effects);
    for (const id of BUILDING_IDS) walk(buildingDef(id).effects ?? []);
    for (const id of GREAT_PERSON_IDS) walk(greatPersonDef(id).legacy);
    for (const id of TECH_IDS) walk(techDef(id).effects ?? []);
    // The luxuries write in the cards' vocabulary and their rows migrated with
    // them (`ResourceEmpirePays`), so the pair they use is read where they are.
    for (const id of RESOURCE_IDS) {
      for (const effect of resourceDef(id).effects ?? []) {
        if (effect.kind === "pays")
          pairs.add(`${effect.where}/${effect.basis ?? "flat"}`);
      }
    }

    const expected = [
      // The hex — step 2 of `docs/yields.md`.
      "hex/flat",
      // The hex counted by the town working it, at step 2 too (batch DT13).
      "hex/count",
      // The town — step 3, and the count's percentage at step 11.
      "city/flat",
      "city/count",
      // The town's share of its own fold — step 10.
      "city/share",
      // One town, once, because an empire line has no basket for a hammer.
      "capital/count",
      // The empire — step 18. The flat bag is the **luxuries'** whole use of the
      // shape (`empireYields` until E5) and no card row carries one today.
      "empire/flat",
      "empire/count",
      "empire/rate",
      // The caravan — steps 6 and 15.
      "route/flat",
      // And the caravan counted by its own length (batch GP3, Marco Polo): the
      // arm was built with GP2 and the roster row that names it is live now, so
      // the pair joins the list the day a row writes it. It pays the **bag**
      // rather than a `to`, as hex/count does, because a route's line is a bag
      // and the road's fold multiplies bags.
      "route/count",
    ];
    for (const pair of expected) expect(pairs.has(pair), pair).toBe(true);
    // **A pair whose arm has no live row** (batch G1). The Curia's science out
    // of its faith buildings was the one `city/mirror` row, and the user's new
    // Curia does not carry it. The arm is kept until the orchestrator rules on
    // removing it. A row that writes the pair again moves it back above.
    const unwritten = ["city/mirror"];
    for (const pair of unwritten) expect(pairs.has(pair), pair).toBe(false);
    // And nothing else: a pair no arm reads would pay nothing at all.
    for (const pair of pairs) expect(expected.includes(pair), pair).toBe(true);
  });
});

// --- the ladder -------------------------------------------------------------

describe("the meter", () => {
  it("spends the culture pool and keeps the overflow", () => {
    const g = game();
    const player = g.state.players[0]!;
    const cost = draftCost(0);
    player.culturePool = cost + 9;
    expect(planDraft(g.state, player)).toEqual({
      cost,
      tier: 1,
      overflow: 9,
      offersGovernment: false,
    });
    settleCultureWindfall(g.state, player);
    expect(player.statecraft.drafts).toBe(1);
    expect(player.culturePool).toBe(9);
    expect(player.statecraft.pendingOrder).toBeDefined();
  });

  it("does not deal a second draft while one is unanswered", () => {
    const g = game();
    const player = g.state.players[0]!;
    // Enough for three drafts at once.
    player.culturePool = draftCost(0) + draftCost(1) + draftCost(2);
    settleCultureWindfall(g.state, player);
    expect(player.statecraft.drafts).toBe(1);
    // The culture is still there — nothing is destroyed, the ladder simply
    // waits for the decision it is owed.
    expect(player.culturePool).toBeGreaterThanOrEqual(draftCost(1));
  });

  it("banks a government offer at the ladder’s rungs without blocking the turn", () => {
    const g = game();
    const player = g.state.players[0]!;
    // Climbed to the *first rung*, whatever it is, rather than to a number
    // written here: the ladder is a pacing dial (4/10/18 since 2026-08-27) and a
    // test that restated it would fail the retune instead of checking it.
    const rung = GOVERNMENT_TIERS[0]!;
    for (let tier = 1; tier <= rung; tier++) {
      player.culturePool = draftCost(player.statecraft.drafts);
      settleCultureWindfall(g.state, player);
      if (tier === rung) continue;
      dispatch(g, {
        type: "chooseOrder",
        playerId: 0,
        optionIndex: 0,
      } as Command);
    }
    expect(player.statecraft.drafts).toBe(rung);
    expect(player.statecraft.pendingGovernment).toEqual({
      tier: rung,
      options: governmentsAtTier(rung),
    });
    // Bankable by design (Entry XV): it does not block End Turn.
    expect(statecraftBlocker(player)).toBeNull();
  });

  it.each(GOVERNMENT_TIERS)("replaces the Order at tier %i with one Doctrine draft on adoption", (tier) => {
    const g = game();
    const player = g.state.players[0]!;
    const sc = player.statecraft;
    sc.drafts = tier - 1;
    sc.orderSkips = 2;
    player.culturePool = draftCost(tier - 1) + draftCost(tier);
    const seed = g.state.rng.state;
    const done = settleCultureWindfall(g.state, player);
    expect(done?.offer).toBeNull();
    expect(done?.government?.tier).toBe(tier);
    expect(g.state.rng.state).toBe(seed);
    expect(sc.drafts).toBe(tier);
    expect(player.culturePool).toBe(draftCost(tier));
    expect(sc.pendingOrder).toBeUndefined();
    expect(sc.pendingDoctrine).toBeUndefined();
    expect(dispatch(g, { type: "adoptGovernment", playerId: 0, choiceIndex: 0 }).ok).toBe(true);
    expect(sc.pendingDoctrine?.options.length).toBeGreaterThan(0);
    expect(sc.pendingOrder).toBeUndefined();
    expect(dispatch(g, { type: "skipDoctrineOffer", playerId: 0 }).ok).toBe(true);
    expect(sc.orderSkips).toBe(2);
    expect(statecraftBlocker(player)).toBeNull();
    runStatecraft(g.state);
    expect(sc.pendingOrder).toBeDefined();
    expect(sc.drafts).toBe(tier + 1);
  });

  it("keeps the same Doctrine hand through a save and never adds an Order", () => {
    const g = game();
    const player = g.state.players[0]!;
    player.statecraft.drafts = GOVERNMENT_TIERS[0]! - 1;
    player.culturePool = draftCost(player.statecraft.drafts);
    settleCultureWindfall(g.state, player);
    g.state = restoreState(snapshotState(g.state));
    expect(dispatch(g, { type: "adoptGovernment", playerId: 0, choiceIndex: 1 }).ok).toBe(true);
    const hand = g.state.players[0]!.statecraft.pendingDoctrine!;
    g.state = restoreState(snapshotState(g.state));
    const sc = g.state.players[0]!.statecraft;
    expect(sc.pendingDoctrine).toEqual(hand);
    expect(dispatch(g, { type: "chooseDoctrine", playerId: 0, optionIndex: 0 }).ok).toBe(true);
    expect(sc.doctrines).toContain(hand.options[0]);
    expect(sc.pendingOrder).toBeUndefined();
    expect(sc.pendingDoctrine).toBeUndefined();
  });

  it("uses only the earned ladder draft when it reaches a government", () => {
    const g = game();
    const player = g.state.players[0]!;
    const tier = GOVERNMENT_TIERS[0]!;
    player.statecraft.drafts = tier - 1;
    player.statecraft.waitingLadderDrafts = 1;
    player.culturePool = draftCost(tier);
    runStatecraft(g.state);
    expect(player.statecraft.pendingGovernment?.tier).toBe(tier);
    expect(player.statecraft.waitingLadderDrafts).toBeUndefined();
    expect(player.statecraft.pendingOrder).toBeUndefined();
    expect(player.culturePool).toBe(draftCost(tier));
  });

  it("blocks the turn on an unanswered Order or Doctrine draft", () => {
    const g = game();
    const player = g.state.players[0]!;
    player.culturePool = draftCost(0);
    settleCultureWindfall(g.state, player);
    expect(statecraftBlocker(player)).toBe("an Order draft is waiting");
    dispatch(g, {
      type: "chooseOrder",
      playerId: 0,
      optionIndex: 0,
    } as Command);
    expect(statecraftBlocker(player)).toBeNull();
  });

  it("leaves the wild out of the ladder", () => {
    const g = createGame({
      seed: 3,
      sizeName: "duel",
      players: [{ name: "Ada", color: "#d4502e", isHuman: true }],
      barbarians: true,
    });
    const wild = g.state.players.find((p) => p.barbarian)!;
    wild.culturePool = 10_000;
    dispatch(g, { type: "endTurn", playerId: 0 });
    expect(wild.statecraft.drafts).toBe(0);
    expect(wild.statecraft.pendingOrder).toBeUndefined();
  });
});

// --- the draw ---------------------------------------------------------------

describe("the draft", () => {
  it("deals three new cards without replacement, from the live pool only", () => {
    const g = game();
    const player = g.state.players[0]!;
    const sc = player.statecraft;
    // Three, because three is what `rules.offers.order` says and nothing this
    // empire holds widens it. The size is a fold now — see `explainOfferSize`.
    const offer = drawOrderOffer(g.state, player);
    expect(offer.options).toHaveLength(3);
    expect(new Set(offer.options).size).toBe(3);
    const pool = new Set(eligibleFor(g.state, player));
    for (const id of offer.options) expect(pool.has(id), id).toBe(true);
    // The hand is the whole offer: there is no fourth face since the levelling
    // ruling of 2026-09-04 — and since D1a the positions it was dealt into ride
    // beside it, so a redraw can keep them.
    expect(Object.keys(offer)).toEqual(["options", "positions"]);
    void sc;
  });

  it("never re-offers a card already held", () => {
    const g = game();
    const player = g.state.players[0]!;
    const sc = player.statecraft;
    for (const id of eligibleFor(g.state, player)) grant(sc, id);
    // Every card the seat's decks can deal it is held, so the bag is empty and
    // the draw hands back what it has — the honest answer.
    expect(eligibleFor(g.state, player)).toEqual([]);
    expect(drawOrderOffer(g.state, player).options).toEqual([]);
  });

  it("deals only cards the empire does not already hold", () => {
    const g = game();
    const player = g.state.players[0]!;
    grant(player.statecraft, "theFieldMass");
    // What holding a card buys since the levelling ruling of 2026-09-04: it
    // leaves the bag. There is no upgrade face for it to be rolled onto —
    // a draft can only ever widen.
    const offer = drawOrderOffer(g.state, player);
    expect(offer.options).not.toContain("theFieldMass");
  });

  it("deals the same hand from the same generator state", () => {
    const a = game(11);
    const b = game(11);
    expect(drawOrderOffer(a.state, a.state.players[0]!)).toEqual(
      drawOrderOffer(b.state, b.state.players[0]!),
    );
  });

  it("adds the card to the collection, once, and clears the offer", () => {
    const g = game();
    const player = g.state.players[0]!;
    const sc = player.statecraft;
    sc.pendingOrder = { options: ["theFieldMass"] };
    expect(
      dispatch(g, {
        type: "chooseOrder",
        playerId: 0,
        optionIndex: 0,
      } as Command).ok,
    ).toBe(true);
    expect(sc.orders).toEqual(["theFieldMass"]);
    expect(sc.pendingOrder).toBeUndefined();
    // A second deal of the same card cannot happen (`livePool` filters it out),
    // and if a hand-edited save contrives one the collection still holds it
    // once: the levelling ruling left no second copy to hold.
    sc.pendingOrder = { options: ["theFieldMass"] };
    dispatch(g, {
      type: "chooseOrder",
      playerId: 0,
      optionIndex: 0,
    } as Command);
    expect(sc.orders).toEqual(["theFieldMass"]);
  });
});

// --- the commands -----------------------------------------------------------

describe("the command matrix", () => {
  /** Every refusal leaves the state byte-identical. The whole contract. */
  function refuses(
    g: ReturnType<typeof game>,
    command: Command,
    fragment: string,
  ): void {
    const before = snapshotState(g.state);
    const result = dispatch(g, command);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(fragment);
    expect(snapshotState(g.state)).toEqual(before);
  }

  it("refuses a pick with no draft outstanding", () => {
    const g = game();
    refuses(
      g,
      { type: "chooseOrder", playerId: 0, optionIndex: 0 } as Command,
      "no Statecraft draft",
    );
  });

  it("refuses an option that was not dealt, and a non-integer index", () => {
    const g = game();
    const player = g.state.players[0]!;
    player.culturePool = draftCost(0);
    settleCultureWindfall(g.state, player);
    refuses(
      g,
      { type: "chooseOrder", playerId: 0, optionIndex: 9 } as Command,
      "not one of the",
    );
    refuses(
      g,
      { type: "chooseOrder", playerId: 0, optionIndex: -1 } as Command,
      "not one of the",
    );
    refuses(
      g,
      { type: "chooseOrder", playerId: 0, optionIndex: 1.5 } as Command,
      "integer optionIndex",
    );
  });

  it("refuses to slot a card the empire does not hold", () => {
    const g = game();
    refuses(
      g,
      {
        type: "slotOrder",
        playerId: 0,
        cardId: "theFieldMass",
        slotIndex: 0,
      } as Command,
      "does not hold",
    );
  });

  it("seats a card by the fit rule, and refuses a misfit in plain words (C2)", () => {
    // **Re-cut for typed chairs** (batch C2): a typed chair takes its own
    // type, the Wildcard chair takes anything. Fixture 1 is a military
    // card in this file (`typeRowsByOldOffice`). Since batch DS9 the
    // chiefdom's three chairs are all Wildcard chairs, so the fit rule is
    // asked of the Council of Elders' typed chairs.
    const g = game();
    const sc = g.state.players[0]!.statecraft;
    sc.government = "councilOfElders";
    sc.slots = slotLayout("councilOfElders").map(() => null);
    bumpRevision(g.state);
    expect(slotLayout(sc.government)).toEqual(["military", "economic", "economic", "civic", "wildcard"]);
    grant(sc, "dominionBloodedSpears");
    refuses(
      g,
      { type: "slotOrder", playerId: 0, cardId: "dominionBloodedSpears", slotIndex: 1 } as Command,
      "is a military card: it fits a military chair or a wildcard chair, and chair 2 is an economic chair",
    );
    expect(
      dispatch(g, { type: "slotOrder", playerId: 0, cardId: "dominionBloodedSpears", slotIndex: 0 } as Command).ok,
    ).toBe(true);
    expect(sc.slots[0]?.card).toBe("dominionBloodedSpears");
  });

  it("refuses a slot index the government does not have", () => {
    const g = game();
    grant(g.state.players[0]!.statecraft, "dominionBloodedSpears");
    refuses(
      g,
      {
        type: "slotOrder",
        playerId: 0,
        cardId: "dominionBloodedSpears",
        slotIndex: 5,
      } as Command,
      "slot(s), not 6",
    );
  });

  it("refuses to double-slot a card, or to fill an occupied slot", () => {
    const g = game();
    const sc = g.state.players[0]!.statecraft;
    grant(sc, "dominionBloodedSpears");
    grant(sc, "theWagonTrains");
    expect(
      dispatch(g, {
        type: "slotOrder",
        playerId: 0,
        cardId: "dominionBloodedSpears",
        slotIndex: 0,
      } as Command).ok,
    ).toBe(true);
    refuses(
      g,
      {
        type: "slotOrder",
        playerId: 0,
        cardId: "dominionBloodedSpears",
        slotIndex: 1,
      } as Command,
      "already slotted",
    );
    refuses(
      g,
      {
        type: "slotOrder",
        playerId: 0,
        cardId: "theWagonTrains",
        slotIndex: 0,
      } as Command,
      "already holds",
    );
  });

  it("refuses every Statecraft verb from a seat that has ended its turn", () => {
    const g = game();
    grant(g.state.players[0]!.statecraft, "dominionBloodedSpears");
    dispatch(g, { type: "endTurn", playerId: 0 });
    for (const [command, fragment] of [
      [
        { type: "chooseOrder", playerId: 0, optionIndex: 0 },
        "cannot choose an Order",
      ],
      [
        {
          type: "slotOrder",
          playerId: 0,
          cardId: "dominionBloodedSpears",
          slotIndex: 0,
        },
        "cannot slot",
      ],
      [{ type: "unslotOrder", playerId: 0, slotIndex: 0 }, "cannot unslot"],
      [
        { type: "adoptGovernment", playerId: 0, choiceIndex: 0 },
        "cannot adopt",
      ],
      [
        { type: "chooseDoctrine", playerId: 0, optionIndex: 0 },
        "cannot choose a Doctrine",
      ],
    ] as [Command, string][]) {
      refuses(g, command, fragment);
    }
  });

  it("refuses an adoption with nothing banked, and a Doctrine pick or pass with no offer", () => {
    const g = game();
    refuses(
      g,
      { type: "adoptGovernment", playerId: 0, choiceIndex: 0 } as Command,
      "no government offer",
    );
    // Since batch C3 an adoption opens a Doctrine *offer*: no culture is spent
    // on it, so the refusals call it an offer rather than a draft.
    refuses(
      g,
      { type: "chooseDoctrine", playerId: 0, optionIndex: 0 } as Command,
      "no Doctrine offer",
    );
    refuses(
      g,
      { type: "skipDoctrineOffer", playerId: 0 } as Command,
      "no Doctrine offer to pass on",
    );
  });

  it("agrees with its own error functions", () => {
    // The rule and the reducer are one function: the screen greys a slot with
    // exactly the sentence the reducer would refuse with.
    const g = game();
    expect(orderChoiceError(g.state, 0, 0)).toContain("no Statecraft draft");
    expect(slotOrderError(g.state, 0, "theFieldMass", 0)).toContain(
      "does not hold",
    );
    expect(unslotOrderError(g.state, 0, 0)).toContain("is empty");
    expect(slotOrderError(g.state, 0, "notACard", 0)).toContain(
      "not a known Order",
    );
  });
});

// --- seals ------------------------------------------------------------------

describe("seals", () => {
  useEngineEffectFixtures(["dominionBloodedSpears","commerceOpenMarket"]);
  it("seals a card on entry, for the empire’s own length", () => {
    const g = game();
    const sc = g.state.players[0]!.statecraft;
    grant(sc, "dominionBloodedSpears");
    dispatch(g, {
      type: "slotOrder",
      playerId: 0,
      cardId: "dominionBloodedSpears",
      slotIndex: 0,
    } as Command);
    expect(sc.slots[0]).toEqual({
      card: "dominionBloodedSpears",
      sealedUntil: g.state.turn + STATECRAFT.meter.sealTurns,
    });
    expect(sealRemaining(g.state, sc.slots[0]!)).toBe(
      STATECRAFT.meter.sealTurns,
    );
  });

  it("refuses to unslot a sealed card, and allows it the turn the seal lifts", () => {
    const g = game();
    const sc = g.state.players[0]!.statecraft;
    grant(sc, "dominionBloodedSpears");
    dispatch(g, {
      type: "slotOrder",
      playerId: 0,
      cardId: "dominionBloodedSpears",
      slotIndex: 0,
    } as Command);
    const before = snapshotState(g.state);
    const refused = dispatch(g, {
      type: "unslotOrder",
      playerId: 0,
      slotIndex: 0,
    } as Command);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error).toContain("sealed for 5 more turns");
    expect(snapshotState(g.state)).toEqual(before);

    g.state.turn = sc.slots[0]!.sealedUntil;
    expect(sealRemaining(g.state, sc.slots[0]!)).toBe(0);
    expect(
      dispatch(g, { type: "unslotOrder", playerId: 0, slotIndex: 0 } as Command)
        .ok,
    ).toBe(true);
    // The card is back in the collection, never lost.
    expect(sc.slots[0]).toBeNull();
    expect(sc.orders).toContain("dominionBloodedSpears");
  });

  it("shortens the seal under Fixture 2 — the metaRule hook", () => {
    const g = game();
    expect(sealTurnsFor(g.state, 0)).toBe(STATECRAFT.meter.sealTurns);
    slot(g.state, 0, "commerceOpenMarket");
    expect(sealTurnsFor(g.state, 0)).toBe(2);
    const sc = g.state.players[0]!.statecraft;
    grant(sc, "dominionBloodedSpears");
    dispatch(g, {
      type: "slotOrder",
      playerId: 0,
      cardId: "dominionBloodedSpears",
      slotIndex: 0,
    } as Command);
    expect(sealRemaining(g.state, sc.slots[0]!)).toBe(2);
  });
});

// --- adoption ---------------------------------------------------------------

describe("adoption", () => {
  /** Climbs to the ladder's **first rung**, whatever the pacing dial says it is. */
  const FIRST_RUNG = GOVERNMENT_TIERS[0]!;

  function toFirstRung(g: ReturnType<typeof game>) {
    const player = g.state.players[0]!;
    for (let tier = 1; tier <= FIRST_RUNG; tier++) {
      player.culturePool = draftCost(player.statecraft.drafts);
      settleCultureWindfall(g.state, player);
      if (tier === FIRST_RUNG) continue;
      dispatch(g, {
        type: "chooseOrder",
        playerId: 0,
        optionIndex: 0,
      } as Command);
    }
    return player;
  }

  it("lays out the new chairs, re-seats the card with its seal lifted, and opens the tier's Doctrine offer", () => {
    const g = game();
    const player = toFirstRung(g);
    const sc = player.statecraft;
    // Slot something and seal it hard.
    grant(sc, "dominionBloodedSpears");
    dispatch(g, {
      type: "slotOrder",
      playerId: 0,
      cardId: "dominionBloodedSpears",
      slotIndex: 0,
    } as Command);
    expect(sealRemaining(g.state, sc.slots[0]!)).toBeGreaterThan(0);

    const choice = sc.pendingGovernment!.options[1]!;
    expect(
      dispatch(g, {
        type: "adoptGovernment",
        playerId: 0,
        choiceIndex: 1,
      } as Command).ok,
    ).toBe(true);

    expect(sc.government).toBe(choice);
    // **The new chairs, and the card kept** (batch C2; the user's ruling of
    // 2026-10-12 that adopting a government keeps the seated cards, in
    // `docs/plans/chairs-build.md`). Fixture 1 is a military card here, so
    // it takes the new council's first Military chair, and its seal is lifted
    // so the council can be laid out afresh.
    expect(sc.slots).toHaveLength(slotLayout(choice).length);
    const at = sc.slots.findIndex((entry) => entry?.card === "dominionBloodedSpears");
    expect(at).toBe(slotLayout(choice).indexOf("military"));
    expect(sealRemaining(g.state, sc.slots[at]!)).toBe(0);
    expect(sc.slots.filter((entry) => entry !== null)).toHaveLength(1);
    expect(sc.orders).toContain("dominionBloodedSpears");
    // The offer is spent, and **the Doctrine offer of the tier opens** (batch
    // C3). This seat holds every deck, and the one Tier I Doctrine in the data
    // so far is Dominion's, so the offer is that one card. It blocks the turn
    // until it is answered, and nothing is held until it is.
    expect(sc.pendingGovernment).toBeUndefined();
    // Since Dominion batch D8 Dominion has five Tier I Doctrines, so the
    // offer holds three of them, each once.
    const offered = sc.pendingDoctrine?.options ?? [];
    expect(offered).toHaveLength(3);
    expect(new Set(offered).size).toBe(3);
    for (const id of offered) expect(poolDoctrines(GOVERNMENT_TIERS[0]!), id).toContain(id);
    expect(statecraftBlocker(player)).toBe("a Doctrine offer is waiting");
    expect(sc.doctrines).toHaveLength(0);
  });

  it("widens the council on adoption and turns no shelf over", () => {
    const g = game();
    const player = toFirstRung(g);
    const before = deckPoolOf(g.state, player);
    dispatch(g, {
      type: "adoptGovernment",
      playerId: 0,
      choiceIndex: 0,
    } as Command);
    // **Re-cut for the decks rework** (D1a): a pool used to turn over whole on
    // adoption, but a seat's decks never change. What an adoption buys now is
    // chairs (the tier's rung), and the seat pool is the same shelf before and
    // after. Which band of that shelf is dealt is a separate question, answered
    // by the draft count alone (`currentBandOf`; the research age stopped
    // counting on 2026-10-17, docs/flags.md (eeeeeee)).
    expect(new Set(deckPoolOf(g.state, player))).toEqual(new Set(before));
    expect(player.statecraft.slots).toHaveLength(chairsAtTier(FIRST_RUNG));
  });

  it("banks the offer until it is claimed", () => {
    const g = game();
    const player = toFirstRung(g);
    // Climb three more tiers without adopting.
    for (let i = 0; i < 3; i++) {
      player.culturePool = draftCost(player.statecraft.drafts);
      settleCultureWindfall(g.state, player);
      dispatch(g, {
        type: "chooseOrder",
        playerId: 0,
        optionIndex: 0,
      } as Command);
    }
    expect(player.statecraft.drafts).toBe(FIRST_RUNG + 3);
    expect(player.statecraft.pendingGovernment!.tier).toBe(FIRST_RUNG);
    expect(
      dispatch(g, {
        type: "adoptGovernment",
        playerId: 0,
        choiceIndex: 0,
      } as Command).ok,
    ).toBe(true);
  });

  it("offers each adoption the Doctrines of its tier, never one already held", () => {
    // **Re-cut for batch C3.** The decks rework (D1a) retired every Doctrine
    // row, and this pinned that an adoption at any tier dealt nothing. Since
    // C3 an adoption offers the Doctrines of its tier from the seat's decks.
    // The data holds one so far (The Steppe Confederacy, Tier I, offered with
    // the tier-4 governments), so the tier-4 adoption offers it and the later
    // ones offer nothing and block nothing. The rungs are reached by writing
    // the count rather than drafting the stocked shelf dry: a seat that has
    // drafted everything its decks can deal is an exhausted hand, which is the
    // other rule this file pins.
    const g = game();
    const player = g.state.players[0]!;
    for (const tier of GOVERNMENT_TIERS) {
      player.statecraft.drafts = tier;
      player.statecraft.pendingGovernment = { tier, options: governmentsAtTier(tier) };
      expect(
        dispatch(g, { type: "adoptGovernment", playerId: 0, choiceIndex: 0 } as Command).ok,
      ).toBe(true);
      expect(player.statecraft.slots).toHaveLength(
        chairsAtTier(tier) + cardExtraChairs(g.state, 0),
      );
      // Since Dominion batch D8 every tier holds three Doctrines or more (five
      // at tiers 4 and 10, three at tiers 18 and 29), so each offer is three
      // cards of its own tier, each once. The seat takes the first card each
      // time.
      const offered = player.statecraft.pendingDoctrine?.options ?? [];
      expect(offered, `tier ${tier}`).toHaveLength(3);
      expect(new Set(offered).size, `tier ${tier}`).toBe(3);
      for (const id of offered) expect(poolDoctrines(tier), `tier ${tier}`).toContain(id);
      expect(
        dispatch(g, { type: "chooseDoctrine", playerId: 0, optionIndex: 0 } as Command).ok,
      ).toBe(true);
      expect(player.statecraft.pendingDoctrine, `tier ${tier}`).toBeUndefined();
      expect(statecraftBlocker(player), `tier ${tier}`).toBeNull();
    }
    expect(player.statecraft.doctrines).toHaveLength(4);
    const [first, tierTwo, tierThree, tierFour] = player.statecraft.doctrines as [
      string,
      string,
      string,
      string,
    ];
    expect(poolDoctrines(GOVERNMENT_TIERS[1]!)).toContain(tierTwo);
    expect(poolDoctrines(GOVERNMENT_TIERS[2]!)).toContain(tierThree);
    expect(poolDoctrines(GOVERNMENT_TIERS[3]!)).toContain(tierFour);
    // A Doctrine already held is never offered again: each later tier-4
    // adoption offers three of the Tier I Doctrines not yet held, or all of
    // them when fewer than three are left, and the one after the last finds
    // the pool spent and opens nothing.
    const tier = GOVERNMENT_TIERS[0]!;
    const tierOne = poolDoctrines(tier);
    expect(tierOne).toContain(first);
    for (let left = tierOne.length - 1; left > 0; left--) {
      player.statecraft.pendingGovernment = { tier, options: governmentsAtTier(tier) };
      expect(
        dispatch(g, { type: "adoptGovernment", playerId: 0, choiceIndex: 0 } as Command).ok,
      ).toBe(true);
      const options = player.statecraft.pendingDoctrine?.options ?? [];
      expect(options, `${left} left`).toHaveLength(Math.min(3, left));
      for (const id of options) {
        expect(tierOne, id).toContain(id);
        expect(player.statecraft.doctrines, id).not.toContain(id);
      }
      expect(
        dispatch(g, { type: "chooseDoctrine", playerId: 0, optionIndex: 0 } as Command).ok,
      ).toBe(true);
    }
    player.statecraft.pendingGovernment = { tier, options: governmentsAtTier(tier) };
    expect(
      dispatch(g, { type: "adoptGovernment", playerId: 0, choiceIndex: 0 } as Command).ok,
    ).toBe(true);
    expect(player.statecraft.pendingDoctrine).toBeUndefined();
    expect([...player.statecraft.doctrines].sort()).toEqual(
      [...tierOne, tierTwo, tierThree, tierFour].sort(),
    );
  });

  it("refuses an adoption while a Doctrine offer waits, so the waiting offer is never written over", () => {
    // Batch C3. An adoption opens a Doctrine offer, and one written over a
    // waiting offer (a wonder's grant, say) would throw that offer away; the
    // reducer asks for the waiting one to be answered first, byte-identically.
    const g = game();
    const player = g.state.players[0]!;
    const tier = GOVERNMENT_TIERS[0]!;
    player.statecraft.drafts = tier;
    player.statecraft.pendingGovernment = { tier, options: governmentsAtTier(tier) };
    player.statecraft.pendingDoctrine = { options: ["theSteppeConfederacy"] };
    const before = snapshotState(g.state);
    const refused = dispatch(g, { type: "adoptGovernment", playerId: 0, choiceIndex: 0 } as Command);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error).toContain("must answer the waiting Doctrine offer");
    expect(snapshotState(g.state)).toEqual(before);
    // Answered, the adoption goes through.
    expect(dispatch(g, { type: "skipDoctrineOffer", playerId: 0 } as Command).ok).toBe(true);
    expect(
      dispatch(g, { type: "adoptGovernment", playerId: 0, choiceIndex: 0 } as Command).ok,
    ).toBe(true);
  });
});

// --- the hooks --------------------------------------------------------------

describe("every hook family, end to end", () => {
  useEngineEffectFixtures(["commerceSaltTithes","theHearthFire","theFieldMass","theApoikia","travellersLetters","thePathfindersCompany","theTempleBaths","theMineralTrade","dominionBloodedSpears","commonFarRunners","landSpeculation","theCountryFair","theLaurionLeases","theDelianLeague","privatePatronage","theGrandCanal","civicReceipts","theSogdianColonies","theForbiddenSilks","theFlyingMoney","provisioningContracts","theYearAndADay","theMuda","theTurnpikeTrusts"]);
  it("tileYield — Fixture 3 is a line in the hex breakdown", () => {
    const g = game();
    const city = found(g.state, 0);
    const tile = getTileAt(g.state.map, city.col, city.row)!;
    // The luxury hex line, which the balance pass of 2026-08-31 moved off Common
    // Granary (now a fact about the *town*) and onto a row of its own.
    tile.resource = "gems";
    bumpRevision(g.state);
    const before = explainTileYield(tile, yieldContextFor(g.state, 0));
    slot(g.state, 0, "commerceSaltTithes");
    const after = explainTileYield(tile, yieldContextFor(g.state, 0));
    expect(after).toHaveLength(before.length + 1);
    const line = after[after.length - 1]!;
    expect(line.source).toBe("Order · Fixture 3");
    expect(line.food).toBe(2);
    expect(line.kind).toBe("add");
    // A hex with no resource is untouched — the condition is the whole rule.
    const bare = getTileAt(g.state.map, city.col, city.row)!;
    delete bare.resource;
    bumpRevision(g.state);
    expect(explainTileYield(bare, yieldContextFor(g.state, 0))).toHaveLength(
      before.length - 1,
    );
  });

  it("foldCity — Fixture 4 pays faith, and the fold is the sum of the list", () => {
    const g = game();
    const city = found(g.state, 0);
    const before = foldCity(g.state, city).faith;
    slot(g.state, 0, "theHearthFire");
    expect(foldCity(g.state, city).faith).toBe(before + 1);
    // The collection is a list of ids since the levelling ruling of 2026-09-04:
    // holding a card twice is not a thing the state can say, so a second entry
    // is the same law read twice and pays once.
    g.state.players[0]!.statecraft.orders = ["theHearthFire"];
    expect(foldCity(g.state, city).faith).toBe(before + 1);
  });

  it("foldCity — a slotted Order pays its printed line, once", () => {
    const g = game();
    const city = found(g.state, 0);
    const before = foldCity(g.state, city).faith;
    // Fixture 5 prints +1 faith in the capital and +1 more for each wildcard
    // Order in a slot. Only the capital line is a *city* line — the reader's
    // candle is an empire line, banked by `collectYields` — so this is the one
    // point. It printed a flat +2 until the synergy pass of 2026-09-05.
    slot(g.state, 0, "theFieldMass");
    expect(foldCity(g.state, city).faith).toBe(before + 1);
    // Out of its office it pays nothing: an Order pays from a slot and nowhere
    // else, which is the clause the ladder never touched.
    g.state.players[0]!.statecraft.slots = [];
    bumpRevision(g.state);
    expect(foldCity(g.state, city).faith).toBe(before);
  });

  it("percentYields — a card joins the city stage rather than multiplying afterwards", () => {
    const g = game();
    const city = found(g.state, 0);
    const player = g.state.players[0]!;
    player.statecraft.doctrines.push("theApoikia");
    bumpRevision(g.state);
    const lines = cityYieldPercents(g.state, city);
    const food = lines.filter(
      (line) => line.yield === "food" && line.source.startsWith("Doctrine"),
    );
    expect(food).toHaveLength(1);
    expect(food[0]!.stage).toBe("city");
    // Entry XVII: the line is in the list; the total is the fold of the list.
    // The sign follows the ground the town stands on.
    const wet = getTileAt(g.state.map, city.col, city.row)!.freshwater;
    expect(food[0]!.percent).toBe(wet ? 30 : -10);
  });

  it("productionBonus — Fixture 7 is a labelled modifier line", () => {
    const g = game();
    const city = found(g.state, 0);
    slot(g.state, 0, "travellersLetters");
    const toward = { kind: "unit", id: "warrior" } as const;
    const lines = productionModifiers(g.state, city, toward);
    const mine = lines.find((line) => line.source === "Order · Fixture 7")!;
    expect(mine.percent).toBe(50);
    expect(mine.stage).toBe("city");
    // Not behind a building — the category is the whole of the rule.
    const building = productionModifiers(g.state, city, {
      kind: "building",
      id: "granary",
    });
    expect(building.some((line) => line.source.includes("Fixture 7"))).toBe(
      false,
    );
  });

  it("rulePercent — Fixture 8 cheapens ground and speeds the border", () => {
    const g = game();
    const city = found(g.state, 0);
    const cell = { col: (city.col + 2) % g.state.map.width, row: city.row };
    const before = tilePurchasePrice(g.state, 0, city.id, cell);
    slot(g.state, 0, "thePathfindersCompany");
    const after = tilePurchasePrice(g.state, 0, city.id, cell);
    expect(after).toBeLessThan(before);
    // Rounded up, as every buying-power line is (`purchaseDiscountLines`). The
    // old ring prices were multiples of four, where up and down agreed; the
    // base of 30 since the ruling of 2026-11-23 is not.
    expect(after).toBe(Math.max(1, Math.ceil((before * 75) / 100)));
  });

  it("happiness and authority — cards are lines in both ledgers", () => {
    const g = game();
    found(g.state, 0);
    const happyBefore = foldMeter(explainHappiness(g.state, 0));
    const writBefore = foldMeter(explainAuthority(g.state, 0));
    slot(g.state, 0, "theTempleBaths");
    // Fixture 10 since the balance pass of 2026-08-31: Census Rolls
    // became Fixture 28 and pays happiness off the capital's rolls now,
    // so the flat writ line moved to the card that still carries one.
    slot(g.state, 0, "theMineralTrade");
    // Batch F scoped the feast to the capital (`docs/history/orders-pass-3.md` §2, the
    // user's own re-cut), so the line is a per-city one and carries its count.
    expect(
      explainHappiness(g.state, 0).some((l) =>
        l.source.startsWith("Order · Fixture 9"),
      ),
    ).toBe(true);
    // Since the synergy pass of 2026-09-05 the writ line is a *count* — one
    // point per economic Order in a slot, at most four — so its label carries
    // the helping the way every other `countScaled` line does, and the card
    // counts itself: Fixture 10 alone is one point.
    expect(
      explainAuthority(g.state, 0).some((l) =>
        l.source.startsWith("Order · Fixture 10"),
      ),
    ).toBe(true);
    expect(foldMeter(explainHappiness(g.state, 0))).toBe(happyBefore + 4);
    expect(foldMeter(explainAuthority(g.state, 0))).toBe(writBefore + 1);
  });

  it("combatLine — Fixture 1 is a labelled line in the forecast", () => {
    const g = createGame({
      seed: 5,
      sizeName: "duel",
      players: [{ name: "Ada", color: "#d4502e", isHuman: true }],
      barbarians: true,
    });
    const wild = g.state.players.find((p) => p.barbarian)!;
    const mine =
      g.state.units.find((u) => u.ownerId === 0 && u.type === "warrior") ??
      createUnit(
        g.state,
        0,
        "warrior",
        g.state.units[0]!.col,
        g.state.units[0]!.row,
      );
    const target = getTileAt(g.state.map, mine.col + 1, mine.row)!;
    createUnit(g.state, wild.id, "warrior", target.col, target.row);
    const before = previewCombat(g.state, mine.id, {
      col: target.col,
      row: target.row,
    });
    if (!before.ok) return; // terrain rolled impassable on this seed; the rule is tested below
    slot(g.state, 0, "dominionBloodedSpears");
    const after = previewCombat(g.state, mine.id, {
      col: target.col,
      row: target.row,
    });
    expect(after.ok).toBe(true);
    if (!after.ok) return;
    // **Two** lines since the 2026-08-28 cut: +2 always, and +4 more against the
    // wild — the card's own sentence at U9's ladder, and six points in this fight.
    const lines = after.bonuses.filter(
      (b) => b.source === "Order · Fixture 1",
    );
    expect(lines.map((b) => b.amount).sort((a, b) => a - b)).toEqual([2, 4]);
    expect(lines.every((b) => b.side === "attacker")).toBe(true);
    expect(after.attackerStrength).toBe(before.attackerStrength + 6);
  });

  it("unitStat — Fixture 11 reaches the one evaluator for each stat", () => {
    const g = game();
    const scout = createUnit(
      g.state,
      0,
      "scout",
      g.state.units[0]!.col,
      g.state.units[0]!.row,
    );
    const warrior = createUnit(
      g.state,
      0,
      "warrior",
      g.state.units[0]!.col,
      g.state.units[0]!.row,
    );
    const sightBefore = sightOf(g.state.map, scout, g.state);
    const warriorSight = sightOf(g.state.map, warrior, g.state);
    slot(g.state, 0, "commonFarRunners");
    // The cards pass of 2026-09-05: the runners stopped being a scout's card and
    // became the empire's eyes — **every** unit sees one hex further, and the
    // filter that used to be the whole of the rule is gone with the movement.
    expect(sightOf(g.state.map, scout, g.state)).toBe(sightBefore + 1);
    expect(sightOf(g.state.map, warrior, g.state)).toBe(warriorSight + 1);
    expect(cardUnitStat(g.state, warrior, "movement")).toBe(0);
  });

  it("cityStat — Fixture 12 raises the walls and is itemised", () => {
    const g = game();
    const city = found(g.state, 0);
    expect(cardCityStat(g.state, city, "defense")).toEqual([]);
    slot(g.state, 0, "landSpeculation");
    expect(cardCityStat(g.state, city, "defense")).toEqual([
      { card: "landSpeculation", source: "Order · Fixture 12", amount: 4 },
    ]);
    expect(cardCityStat(g.state, city, "sight")).toHaveLength(1);
    // One line, because the card prints one. It printed a second at level 2
    // until the levelling ruling of 2026-09-04; the reader that folded them is
    // unchanged and a row printing two clauses would still land as two lines.
    playerById(g.state, 0)!.statecraft.slots = [];
    bumpRevision(g.state);
    expect(cardCityStat(g.state, city, "defense")).toEqual([]);
  });

  it("renown — the Council of Elders is a line per empire, with its arithmetic shown", () => {
    const g = game();
    const sc = playerById(g.state, 0)!.statecraft;
    // A government that says nothing about renown says nothing about renown.
    expect(cardRenownLines(g.state, 0)).toEqual([]);
    sc.government = "councilOfElders";
    bumpRevision(g.state);
    // No cities, no counsel: a zero pays no line rather than a line worth zero.
    expect(cardRenownLines(g.state, 0)).toEqual([]);
    const city = found(g.state, 0);
    expect(cardRenownLines(g.state, 0)).toEqual([
      {
        card: "councilOfElders",
        // One line with the multiplicand and the count in it — not one line per
        // town for a reader to add up.
        source: "Government · Council of Elders · 1 per city × 1",
        family: null,
        amount: 1,
      },
    ]);
    void city;
  });

  it("countScaled — Fixture 13 scales with what the empire holds, capped where capped", () => {
    const g = game();
    found(g.state, 0);
    slot(g.state, 0, "theCountryFair");
    // No luxuries: no line at all, rather than a line worth nothing.
    expect(
      explainCardEmpireYields(g.state, 0).some((l) => l.card === "theCountryFair"),
    ).toBe(false);
  });

  it("rateConversion — Fixture 14 reads the turn’s rate, not the bank", () => {
    const g = game();
    found(g.state, 0);
    g.state.players[0]!.statecraft.doctrines.push("theLaurionLeases");
    bumpRevision(g.state);
    expect(
      explainCardEmpireYields(g.state, 0, { faithPerTurn: 7 }).find(
        (l) => l.card === "theLaurionLeases",
      )?.gold,
    ).toBe(7);
    // Zero rate, no line — a card that pays nothing is not in the list.
    expect(
      explainCardEmpireYields(g.state, 0, { faithPerTurn: 0 }).some(
        (l) => l.card === "theLaurionLeases",
      ),
    ).toBe(false);
  });

  it("rateConversion — the reading is taken only when a card asks for one", () => {
    // Batch H18. `foldEmpireRates` prices every town in the realm, only this arm
    // reads it, and `explainEmpireCardYields` is asked twice per card stamp,
    // once per Ledger open and once per top-bar refresh — so it hands the
    // *taking* of the reading in rather than the reading, and an empire holding
    // no such card never pays for a figure nothing looks at. What must not move
    // is the answer for an empire that does hold one.
    const g = game();
    const city = found(g.state, 0);
    city.buildings.push("shrine", "altar");
    bumpRevision(g.state);
    refreshCityDerived(g.state, city);
    g.state.players[0]!.statecraft.doctrines.push("theLaurionLeases");
    bumpRevision(g.state);
    // The lazy form and the eager one, on the very same board: one list.
    expect(explainEmpireCardYields(g.state, 0)).toEqual(
      explainCardEmpireYields(g.state, 0, foldEmpireRates(g.state, 0)),
    );
    // And the thunk is resolved **once**, so two conversions read one set of
    // books exactly as they did when the reading was taken up front.
    let takings = 0;
    const lines = explainCardEmpireYields(g.state, 0, () => {
      takings += 1;
      return foldEmpireRates(g.state, 0);
    });
    expect(lines).toEqual(explainEmpireCardYields(g.state, 0));
    expect(takings).toBe(1);
    // An empire holding no such card never asks at all.
    g.state.players[0]!.statecraft.doctrines = [];
    bumpRevision(g.state);
    let asked = 0;
    explainCardEmpireYields(g.state, 0, () => {
      asked += 1;
      return {};
    });
    expect(asked).toBe(0);
  });

  it("windfallRider — Fixture 15 changes the printed number", () => {
    const g = game();
    g.state.players[0]!.statecraft.doctrines.push("theDelianLeague");
    bumpRevision(g.state);
    const payout = windfallPayout(g.state, 0, "chop", 20);
    // The rider is part of the printed number (Entry XVIII.5), not a
    // multiplication of a settled one.
    expect(payout.amount).toBe(40);
    expect(payout.grants).toEqual([
      {
        card: "theDelianLeague",
        source: "Doctrine · Fixture 15",
        yield: "culture",
        amount: 10,
      },
    ]);
    // Percentages on one occasion sum before multiplying once. Two riders on the
    // *chop* now, because Fixture 21 stopped paying for camps when the
    // master list gave it the conversion instead.
    expect(windfallPayout(g.state, 0, "chop", 20).amount).toBe(40);
    slot(g.state, 0, "privatePatronage");
    expect(windfallPayout(g.state, 0, "camp", 10).amount).toBe(20);
    g.state.players[0]!.statecraft.doctrines.push("theGrandCanal");
    bumpRevision(g.state);
    // Fixture 17 pays no camp percentage either: a rider that does not name
    // this occasion is simply not on this payout.
    expect(windfallPayout(g.state, 0, "camp", 10).amount).toBe(20);
  });

  it("foundingRider — Fixture 18 founds a bigger town", () => {
    const g = game();
    slot(g.state, 0, "civicReceipts");
    expect(cardFoundingRider(g.state, 0)).toEqual({
      population: 1,
      buildings: [],
      roads: false,
      claims: 0,
      ranks: [],
    });
    const city = found(g.state, 0);
    expect(city.population).toBe(2);
  });

  it("foundingRider — The Founders’ Road founds no hall, and pays every town its culture", () => {
    // Re-pinned by the user's card pass of 2026-09-03: the free Monument and its
    // first-five count are gone, and the road bought a culture line instead. So
    // `CardFoundingRiderEffect.maxCities` is a field **no live row carries** —
    // held for the day a card counts its first towns again, and read by
    // `cardFoundingRider` exactly as it was. What is pinned here is the row as
    // the user wrote it: nothing is founded with a building, and every town of
    // the realm is a culture better off.
    const g = game();
    g.state.players[0]!.statecraft.doctrines.push("theSogdianColonies");
    bumpRevision(g.state);
    expect(cardFoundingRider(g.state, 0).buildings).toEqual([]);
    const city = found(g.state, 0);
    expect(city.buildings).not.toContain("monument");
    const line = explainCardCityYields(g.state, city).find(
      (l) => l.card === "theSogdianColonies",
    )!;
    expect(line.culture).toBe(1);
    // Every town, however many there are — the clause carries no scope at all.
    const second = foundCityAt(
      g.state,
      0,
      getTileAt(g.state.map, (city.col + 5) % g.state.map.width, city.row)!,
    )!;
    expect(
      explainCardCityYields(g.state, second).find(
        (l) => l.card === "theSogdianColonies",
      )!.culture,
    ).toBe(1);
  });

  it("conditionRule — Fixture 20 opens and closes with the city count", () => {
    const g = game();
    const city = found(g.state, 0);
    g.state.players[0]!.statecraft.doctrines.push("theForbiddenSilks");
    bumpRevision(g.state);
    const open = cityYieldPercents(g.state, city).filter((l) =>
      l.source.includes("Fixture 20"),
    );
    // `yield: 'all'` expands into one labelled line per voice.
    expect(open).toHaveLength(6);
    expect(open.every((l) => l.percent === 30 && l.stage === "city")).toBe(
      true,
    );
    // A **fifth** city closes the gate, and the clause simply stops existing.
    // The master-list cut of 2026-08-28 widened the crown from three cities to
    // four, so a fourth town is still a hermit's and the fifth is the one that
    // is not.
    for (let i = 0; i < 3; i++) g.state.cities.push({ ...city, id: 800 + i });
    // A bench that pokes the board by hand is a writer and says so — the
    // contract on `GameState.revision` since batch E2, and the thing batch M3's
    // shadow run is able to catch (`src/sim/slate.ts`).
    bumpRevision(g.state);
    expect(
      cityYieldPercents(g.state, city).some((l) => l.source.includes("Fixture 20")),
    ).toBe(true);
    g.state.cities.push({ ...city, id: 899 });
    bumpRevision(g.state);
    expect(
      cityYieldPercents(g.state, city).some((l) => l.source.includes("Fixture 20")),
    ).toBe(false);
  });

  it("actionRule, behaviorRule, offerRider, meterRule — the flag-shaped hooks", () => {
    const g = game();
    expect(cardActionRule(g.state, 0, "freeChop")).toBe(false);
    g.state.players[0]!.statecraft.doctrines.push("theGrandCanal");
    bumpRevision(g.state);
    expect(cardActionRule(g.state, 0, "freeChop")).toBe(true);

    // The pact's one surviving clause since the user's card pass of 2026-09-03
    // — it was three named rules and is now one, so the hook is read through the
    // rule a live row still carries. `barbariansPassive` and `noCampClearing`
    // are held in the vocabulary with no row naming them; their verbs are pinned
    // further down, driven by a timed effect.
    expect(cardBehaviorRule(g.state, 0, "barbarianKillsConvert")).toBe(false);
    g.state.players[0]!.statecraft.doctrines.push("theFlyingMoney");
    bumpRevision(g.state);
    expect(cardBehaviorRule(g.state, 0, "barbarianKillsConvert")).toBe(true);

    // B1b's one new rule, and the second behaviour rule a live row names. It
    // was Tyranny's until batch G1; Fixture 22 is the live row now, a
    // seated Order rather than a government, read by the same walk.
    // The row names mounted units, so the rule is asked of a horseman.
    expect(cardBehaviorRule(g.state, 0, "freePillage", "horseman")).toBe(false);
    slot(g.state, 0, "provisioningContracts");
    expect(cardBehaviorRule(g.state, 0, "freePillage", "horseman")).toBe(true);
    expect(cardBehaviorRule(g.state, 0, "freePillage", "warrior")).toBe(false);

    expect(cardOfferRule(g.state, 0, "discoveryClaimAll")).toBe(false);
    g.state.players[0]!.statecraft.doctrines.push("theYearAndADay");
    bumpRevision(g.state);
    expect(cardOfferRule(g.state, 0, "discoveryClaimAll")).toBe(true);
  });

  it("meterRule — Fixture 24 reprices a captured city in the writ ledger", () => {
    const g = game();
    const city = found(g.state, 0);
    const second = found(g.state, 1);
    second.ownerId = 0;
    second.captured = true;
    void city;
    const before = explainAuthority(g.state, 0).find((l) =>
      l.source.includes("captured"),
    )!;
    g.state.players[0]!.statecraft.doctrines.push("theMuda");
    bumpRevision(g.state);
    const after = explainAuthority(g.state, 0).find((l) =>
      l.source.includes("captured"),
    )!;
    expect(after.value).toBeGreaterThan(before.value);
    // A captured city costs 4 since the authority rework (user, 2026-08-29).
    // Fixture 24 *sets* the price since the Æra III fork (2026-09-05) — the user's
    // own rewrite of the row — and one is the least the writ allows (`cityCosts`
    // floors it, Entry XIV.D.2), so a conquest is as cheap as any law can make it.
    expect(after.value).toBe(-1);
  });

  it("rulePercent — The Removal to Xianyang makes settlers dearer", () => {
    // The fixture was Fixture 25 until the orders pass of
    // 2026-09-10 re-themed that Doctrine to the horse (`docs/flags.md` (xxx)
    // mark 1), and then Daughter Cities until batch TT1 cut its discount
    // (`docs/flags.md` (iiiiiii)). The **shape** is what this arm pins, and a
    // Scientific Doctrine is the live carrier of `settlerCost` now.
    const g = game();
    const player = g.state.players[0]!;
    player.unitsBuilt.settler = 3;
    const before = unitProductionCost(g.state, 0, "settler");
    player.statecraft.doctrines.push("theRemovalToXianyang" as never);
    bumpRevision(g.state);
    const after = unitProductionCost(g.state, 0, "settler");
    expect(after).toBeGreaterThan(before);
    // The ladder is not stopped, so the surcharge lands on the escalated price
    // rather than on the base one.
    expect(after).toBe(Math.floor((before * 200) / 100));
  });

  it("unitStat — Fixture 25 puts a point of movement under a horseman", () => {
    const g = game();
    const seat = g.state.units[0]!;
    const horseman = createUnit(g.state, 0, "horseman", seat.col, seat.row);
    const warrior = createUnit(g.state, 0, "warrior", seat.col, seat.row);
    const before = fullMovement(horseman, g.state);
    g.state.players[0]!.statecraft.doctrines.push("theTurnpikeTrusts");
    bumpRevision(g.state);
    expect(fullMovement(horseman, g.state)).toBe(before + 1);
    // And nothing else: the filter names the horse's own silhouette.
    expect(cardUnitStat(g.state, warrior, "movement")).toBe(0);
  });
});

// --- determinism ------------------------------------------------------------

describe("determinism", () => {
  useEngineEffectFixtures(["theSeaBan","theFieldMass","theTempleBaths"]);
  it("round-trips a save with Statecraft in it", () => {
    const g = game(19);
    const player = g.state.players[0]!;
    for (let turn = 0; turn < 12; turn++) {
      player.culturePool += 30;
      if (player.statecraft.pendingOrder) {
        dispatch(g, {
          type: "chooseOrder",
          playerId: 0,
          optionIndex: 0,
        } as Command);
      }
      dispatch(g, { type: "endTurn", playerId: 0 });
      dispatch(g, { type: "endTurn", playerId: 1 });
    }
    // The pool is topped up outside the log, so a replay cannot reproduce the
    // drafts — what this pins is the *shape*: the field serialises, survives
    // JSON, and comes back identical.
    const text = snapshotState(g.state);
    expect(JSON.parse(text).schemaVersion).toBe(SCHEMA_VERSION);
    expect(JSON.parse(text).players[0].statecraft).toEqual(player.statecraft);
    // A player who has never drafted serialises as the opening state exactly.
    expect(JSON.parse(text).players[1].statecraft).toEqual(
      newPlayerStatecraft(),
    );
  });

  it("keeps the live-effect walk in one fixed order", () => {
    const g = game();
    const player = g.state.players[0]!;
    player.statecraft.doctrines.push("theSeaBan");
    bumpRevision(g.state);
    slot(g.state, 0, "theFieldMass");
    slot(g.state, 0, "theTempleBaths");
    // Government, then Doctrines in the order taken, then slots in slot order.
    // Fixture 5 carries two effects since the synergy pass — the capital's
    // candle and the wildcard reader — and both walk under the card's own name,
    // in the row's own order.
    expect(liveEffects(g.state, 0).map((e) => e.source)).toEqual([
      "Doctrine · Fixture 26",
      "Order · Fixture 5",
      "Order · Fixture 5",
      "Order · Fixture 9",
      // Batch F: the feast is two clauses now — cheer in the capital and song
      // in every town — and both walk under the card's own name, in row order.
      "Order · Fixture 9",
    ]);
  });
});

// --- rule 5, with cards on the table ----------------------------------------

describe("rule 5 holds with cards active", () => {
  useEngineEffectFixtures(["theFieldMass","theMissiDominici","travellersLetters","theForbiddenSilks","theHearthFire","theApoikia","theTempleBaths","theCommonRoad","theReturnLeg","theDelianLeague","theWagonTrains","dominionBloodedSpears","commonFarRunners"]);
  /**
   * The claim, restated for this vocabulary: **every total is the fold of its
   * own breakdown, and a card is a line in the breakdown rather than a
   * multiplication beside it.** These are identity tests — they recompute the
   * headline from the list the interface prints and demand the two agree — which
   * is the only kind that catches a hook that pays into a total without joining
   * the list.
   */
  function withCards(seat = 0) {
    const g = game(29);
    const city = found(g.state, seat);
    // One card of each shape that touches a yield, at once, so the folds are
    // exercised against a *stack* rather than a single line.
    slot(g.state, seat, "theFieldMass");
    slot(g.state, seat, "theMissiDominici");
    slot(g.state, seat, "travellersLetters");
    g.state.players[seat]!.statecraft.doctrines.push("theForbiddenSilks");
    bumpRevision(g.state);
    return { g, city };
  }

  it("the city’s flat lines fold to the difference the cards make", () => {
    const g = game(29);
    const city = found(g.state, 0);
    const before = foldCity(g.state, city);
    // Fixture 4 rather than Fixture 5 since the balance pass of
    // 2026-08-31: the capital's candles moved to Fixture 5 and the flat "+1
    // faith in every city" it used to carry became a row of its own.
    slot(g.state, 0, "theHearthFire");
    slot(g.state, 0, "theMissiDominici");
    const lines = explainCardCityYields(g.state, city);
    // Batch F put the shrines' candles in the capital and counted them per
    // town held, so the line is a `countScaled` capital payout and lands after
    // the flat one — the fold below is the claim, not the order.
    expect(lines.map((line) => line.source)).toEqual([
      "Order · Fixture 27",
      "Order · Fixture 4 · ×1",
    ]);
    const after = foldCity(g.state, city);
    // The fold of the list is exactly the change in the total — no card pays
    // into a headline without a line saying so.
    const fold = foldCardYields(lines);
    expect(after.faith - before.faith).toBe(fold.faith);
    expect(after.gold - before.gold).toBe(fold.gold);
  });

  it("the two stages are applied once, in order, floored once", () => {
    const { g, city } = withCards();
    const sums = foldCityStages(g.state, city, city.queue[0]);
    // Recomputed from the printed lines: the panel's arithmetic and the
    // simulation's are one function (`foldStageSums`), and this asserts it by
    // folding the list the panel would print.
    const printed = cityYieldPercents(g.state, city);
    for (const key of [
      "food",
      "production",
      "gold",
      "science",
      "culture",
      "faith",
    ] as const) {
      const expected = printed
        .filter((line) => line.yield === key)
        .reduce(
          (acc, line) => {
            if (line.stage === "city") acc.city += line.percent;
            else acc.empire += line.percent;
            return acc;
          },
          { city: 0, empire: 0 },
        );
      // Production also carries the hammers behind *this build*, which join the
      // city stage rather than standing beside it.
      if (key !== "production") expect(sums[key], key).toEqual(expected);
      else expect(sums[key].empire, key).toBe(expected.empire);
    }
  });

  it("a card’s percentage sums with the others rather than multiplying after them", () => {
    const g = game(29);
    const city = found(g.state, 0);
    const player = g.state.players[0]!;
    // Two sources of a city-stage percentage on the same yield.
    player.statecraft.doctrines.push("theForbiddenSilks");
    bumpRevision(g.state);
    player.statecraft.doctrines.push("theApoikia");
    bumpRevision(g.state);
    const food = cityYieldPercents(g.state, city).filter(
      (line) => line.yield === "food" && line.stage === "city",
    );
    expect(food.length).toBeGreaterThanOrEqual(2);
    const summed = food.reduce((total, line) => total + line.percent, 0);
    expect(foldCityStages(g.state, city, city.queue[0]).food.city).toBe(summed);
  });

  it("both meters stay the fold of their own ledgers", () => {
    const { g } = withCards();
    slot(g.state, 0, "theTempleBaths");
    slot(g.state, 0, "theCommonRoad");
    expect(happinessOf(g.state, 0)).toBe(
      foldMeter(explainHappiness(g.state, 0)),
    );
    expect(authorityOf(g.state, 0)).toBe(
      foldMeter(explainAuthority(g.state, 0)),
    );
  });

  it("a tile’s total stays the fold of its own breakdown", () => {
    const g = game(29);
    const city = found(g.state, 0);
    const tile = getTileAt(g.state.map, city.col, city.row)!;
    tile.resource = "wheat";
    slot(g.state, 0, "theReturnLeg");
    const ctx = yieldContextFor(g.state, 0);
    expect(foldTile(tile, ctx)).toEqual(
      foldTileLines(explainTileYield(tile, ctx)),
    );
  });

  it("a windfall’s printed number is the fold of its own riders", () => {
    const g = game(29);
    g.state.players[0]!.statecraft.doctrines.push("theDelianLeague");
    bumpRevision(g.state);
    slot(g.state, 0, "theWagonTrains");
    const payout = windfallPayout(g.state, 0, "chop", 20);
    // Every rider that touched it is named, so the announce line can say why a
    // chop paid forty.
    expect(payout.lines.map((line) => line.source)).toEqual([
      "Doctrine · Fixture 15",
      "Doctrine · Fixture 15",
    ]);
    expect(payout.amount).toBe(40);
    // And a rider on a different occasion is not on this one.
    expect(
      windfallPayout(g.state, 0, "camp").grants.map((g2) => g2.yield),
    ).toEqual(["food"]);
  });

  /**
   * **No live row carries `perSlottedOrder` since batch G1.** War Chief was its
   * one row, and the user's new War Chief pays a flat 10 science and 10 culture
   * a kill. The field and its arm stay until the orchestrator rules on them, so
   * these tests lend the flag to War Chief's two kill riders for their length
   * and hand it straight back, as the composition test always did for `perAge`.
   */
  const lendPerSlottedOrder = (run: () => void): void => {
    const riders = governmentDef("warChief").effects.filter(
      (effect) => effect.kind === "windfallRider" && effect.occasion === "kill",
    ) as CardWindfallRiderEffect[];
    expect(riders).toHaveLength(2);
    for (const rider of riders) rider.perSlottedOrder = true;
    try {
      run();
    } finally {
      for (const rider of riders) delete rider.perSlottedOrder;
    }
  };

  it("perSlottedOrder — War Chief’s kill pays by the council he keeps", () => {
    const kill = (orders: OrderId[]) => {
      const g = game(29);
      const sc = playerById(g.state, 0)!.statecraft;
      sc.government = "warChief";
      bumpRevision(g.state);
      // Slotted, not merely held: the whole of what this rider prices is the
      // scarce decision, so an Order in the pocket buys nothing.
      sc.slots = orders.map((id) => ({ card: id, sealedUntil: 0 }));
      bumpRevision(g.state);
      for (const id of orders) sc.orders.push(id);
      expect(filledOrderSlots(g.state, 0)).toBe(orders.length);
      const payout = windfallPayout(g.state, 0, "kill");
      return payout.grants.map((grant) => [grant.yield, grant.amount] as const);
    };
    lendPerSlottedOrder(() => {
      // An empty council pays **nothing**, and pays it silently — the zero
      // grants are dropped rather than printed as noughts a player cannot act on.
      expect(kill([])).toEqual([]);
      expect(kill(["dominionBloodedSpears"])).toEqual([
        ["science", 10],
        ["culture", 10],
      ]);
      expect(kill(["dominionBloodedSpears", "theWagonTrains", "commonFarRunners"])).toEqual([
        ["science", 30],
        ["culture", 30],
      ]);
    });
  });

  it("War Chief's own kill pays a flat 10 science and 10 culture (batch G1)", () => {
    const g = game(29);
    const sc = playerById(g.state, 0)!.statecraft;
    sc.government = "warChief";
    bumpRevision(g.state);
    // An empty council pays the same as a full one: the figure no longer reads
    // the chairs.
    expect(windfallPayout(g.state, 0, "kill").grants.map((grant) => [grant.yield, grant.amount])).toEqual([
      ["science", 10],
      ["culture", 10],
    ]);
  });

  it("perSlottedOrder composes with perAge as a product, not as a second percentage", () => {
    const g = game(29);
    const sc = playerById(g.state, 0)!.statecraft;
    sc.government = "warChief";
    bumpRevision(g.state);
    sc.orders.push("dominionBloodedSpears", "theWagonTrains");
    sc.slots = [
      { card: "dominionBloodedSpears", sealedUntil: 0 },
      { card: "theWagonTrains", sealedUntil: 0 },
    ];
    bumpRevision(g.state);
    // Æra II. Nothing on the table carries both flags on one rider today, so the
    // composition is pinned by lending War Chief's science rider the era for the
    // length of this test and handing it straight back — the alternative is a
    // product nobody checks until the first card that wants one.
    // An Æra-II empire. Re-read against the tree pass of 2026-08-30, which put
    // Currency in Æra II and Mathematics and Rhetoric in Æra III — one node of
    // the second age is all the era multiplier is being asked about.
    playerById(g.state, 0)!.techsResearched.push("currency" as never);
    bumpRevision(g.state);
    const rider = governmentDef("warChief").effects.find(
      (effect) =>
        effect.kind === "windfallRider" && effect.grant?.yield === "science",
    ) as CardWindfallRiderEffect;
    rider.perAge = true;
    try {
      lendPerSlottedOrder(() => {
        const payout = windfallPayout(g.state, 0, "kill");
        // 10 × 2 slots × 2 æra = 40. The culture rider, which asked for no era,
        // is 10 × 2 — a multiplier is a fact about *its own rider* and never
        // about the payout.
        expect(payout.grants.map((grant) => [grant.yield, grant.amount])).toEqual(
          [
            ["science", 40],
            ["culture", 20],
          ],
        );
        // Both multipliers are annotated, so the announcement can say why.
        expect(payout.lines.map((line) => line.note)).toEqual([
          "×2 (Æra II)",
          "×2 (slotted Orders)",
          "+40 science",
          "×2 (slotted Orders)",
          "+20 culture",
        ]);
      });
    } finally {
      delete rider.perAge;
    }
  });

  it("perSlottedOrder pays into the empire’s banks, and only what it printed", () => {
    const g = game(29);
    const player = playerById(g.state, 0)!;
    player.statecraft.government = "warChief";
    bumpRevision(g.state);
    player.statecraft.drafts = 20; // No draft threshold in the way of the arithmetic.
    player.statecraft.orders.push("dominionBloodedSpears");
    player.statecraft.slots = [{ card: "dominionBloodedSpears", sealedUntil: 0 }];
    bumpRevision(g.state);
    const science = player.sciencePool;
    const culture = player.culturePool;
    lendPerSlottedOrder(() => {
      // Asking twice is asking once: the multiplier is a *reading* of the slots,
      // with no counter to tick and no draw to spend, which is what keeps a
      // preview free and a replay byte-identical.
      const before = snapshotState(g.state);
      expect(windfallPayout(g.state, 0, "kill")).toEqual(
        windfallPayout(g.state, 0, "kill"),
      );
      expect(snapshotState(g.state)).toEqual(before);
      payWindfallGrants(g.state, player, windfallPayout(g.state, 0, "kill"));
    });
    expect(player.sciencePool - science).toBe(10);
    expect(player.culturePool - culture).toBe(10);
  });
});

// --- the hooks that change a verb rather than a number ----------------------

describe("the behavioural hooks, in the verbs they change", () => {
  useEngineEffectFixtures(["theGrandCanal","theDelianLeague","theFactorsHouses","provisioningContracts","thePlantersCharter","theTreatyPorts","theFlyingMoney","theYearAndADay","thePeaceOfLodi","commerceOpenMarket","landSpeculation"]);
  /**
   * A flag test proves a card is *readable*; these prove it is *read*. Every one
   * of these hooks reaches into a verb rather than into a ledger, so the only
   * honest coverage is to run the verb twice and diff the world.
   */

  it("actionRule freeChop — a worker keeps its charge", () => {
    const g = game(41);
    const worker = createUnit(
      g.state,
      0,
      "worker",
      g.state.units[0]!.col,
      g.state.units[0]!.row,
    );
    const tile = getTileAt(g.state.map, worker.col, worker.row)!;
    tile.feature = "forest";
    delete tile.resource;
    const before = worker.chargesLeft!;
    g.state.players[0]!.statecraft.doctrines.push("theGrandCanal");
    bumpRevision(g.state);
    chopFeatureAt(g.state, worker, tile);
    expect(worker.chargesLeft).toBe(before);
    expect(tile.feature).toBe("none");
  });

  it("windfallRider chop — the timber banked is the printed number, riders folded in", () => {
    const plain = (doctrine?: "theDelianLeague") => {
      const g = game(41);
      const city = found(g.state, 0);
      // The tier is pushed high so the ten culture the rider pays does **not**
      // cross a draft threshold: this test is about what the chop *grants*, and
      // the settlement that a grant can trigger has its own test above.
      g.state.players[0]!.statecraft.drafts = 20;
      if (doctrine) g.state.players[0]!.statecraft.doctrines.push(doctrine);
      bumpRevision(g.state);
      const worker = createUnit(g.state, 0, "worker", city.col, city.row);
      const tile = getTileAt(g.state.map, worker.col, worker.row)!;
      tile.feature = "forest";
      delete tile.resource;
      city.hammerBasket = 0;
      city.queue = [];
      const cultureBefore = g.state.players[0]!.culturePool;
      chopFeatureAt(g.state, worker, tile);
      return {
        hammers: city.hammerBasket,
        culture: g.state.players[0]!.culturePool - cultureBefore,
      };
    };
    const bare = plain();
    const wood = plain("theDelianLeague");
    expect(wood.hammers).toBe(bare.hammers * 2);
    expect(wood.culture).toBe(10);
  });

  it("windfallRider pillage — the salvage, the gold rider and the heal all land", () => {
    // **The base and the rider stack, in one composition** (2026-08-28). The raid
    // itself now pays `improvements.pillageHeal`; Fixture 31's own heal is a
    // rider *on top of* that figure, exactly as its +10 gold is a rider on top of
    // the salvage. `windfallPayout` composes both before a coin or a hit point
    // moves, so what the card is worth is the difference between the two runs and
    // never a second multiplication.
    const g = game(41);
    const raider = createUnit(
      g.state,
      0,
      "warrior",
      g.state.units[0]!.col,
      g.state.units[0]!.row,
    );
    raider.hp = 40;
    const tile = getTileAt(g.state.map, raider.col, raider.row)!;
    tile.improvement = "farm";
    slot(g.state, 0, "theFactorsHouses");
    const gold = g.state.players[0]!.gold;
    const raid = pillageAt(g.state, raider, tile);
    expect(g.state.players[0]!.gold).toBe(
      gold + RULES.improvements.pillageGold + 10,
    );
    // The report carries the **salvage**; the rider's +10 is a grant paid beside
    // it into the same bank, which is `CampBounty.gold`'s reading exactly.
    expect(raid.gold).toBe(RULES.improvements.pillageGold);
    expect(raider.hp).toBe(40 + RULES.improvements.pillageHeal + 25);
    expect(raid.heal).toBe(RULES.improvements.pillageHeal + 25);
    // Capped at the type's maximum, like every other heal in the game — and the
    // report says what the bar moved by, not what was offered.
    raider.hp = 95;
    tile.improvement = "farm";
    raider.movesLeft = 2;
    const second = pillageAt(g.state, raider, tile);
    expect(raider.hp).toBe(100);
    expect(second.heal).toBe(5);
  });

  it("behaviorRule freePillage — the steppe riders ride on after the fire", () => {
    // The rule was Tyranny's until batch G1. Fixture 22 is the live
    // row now, for mounted units. Run the way every other hook here is: the
    // same raid twice, and the difference is the law.
    const raid = (riders: boolean) => {
      const g = game(41);
      const raider = createUnit(
        g.state,
        0,
        "horseman",
        g.state.units[0]!.col,
        g.state.units[0]!.row,
      );
      const tile = getTileAt(g.state.map, raider.col, raider.row)!;
      tile.improvement = "farm";
      if (riders) slot(g.state, 0, "provisioningContracts");
      bumpRevision(g.state);
      const before = raider.movesLeft;
      pillageAt(g.state, raider, tile);
      return { before, after: raider.movesLeft };
    };
    const ordinary = raid(false);
    expect(ordinary.after).toBe(ordinary.before - 1);
    const steppe = raid(true);
    expect(steppe.after).toBe(steppe.before);
    // And the farm still burns — what the law withholds is the point, not the
    // verb, so the riders' raid is the same raid.
    expect(steppe.before).toBe(ordinary.before);
  });

  it("pays the base heal with no card slotted at all", () => {
    // The half the riders used to be the only source of. A raid heals because it
    // is a raid; Fixture 31 only makes it heal *more*.
    const g = game(41);
    const raider = createUnit(
      g.state,
      0,
      "warrior",
      g.state.units[0]!.col,
      g.state.units[0]!.row,
    );
    raider.hp = 40;
    const tile = getTileAt(g.state.map, raider.col, raider.row)!;
    tile.improvement = "farm";
    const raid = pillageAt(g.state, raider, tile);
    expect(raid.heal).toBe(RULES.improvements.pillageHeal);
    expect(raid.gold).toBe(RULES.improvements.pillageGold);
    expect(raid.warning).toBeNull();
  });

  it("windfallRider growth — Fixture 32 pays the town that grew", () => {
    const g = game(41);
    const city = found(g.state, 0);
    slot(g.state, 0, "thePlantersCharter");
    city.foodBasket = growthThreshold(city.population) + 5;
    city.hammerBasket = 0;
    city.queue = [];
    const before = city.population;
    settleGrowthWindfall(g.state, city);
    expect(city.population).toBe(before + 1);
    expect(city.hammerBasket).toBe(10);
  });

  it("actionRule doubleOverflow — the overflow doubles, and only the overflow", () => {
    const each = (card?: OrderId) => {
      const g = game(41);
      const city = found(g.state, 0);
      if (card) slot(g.state, 0, card);
      city.queue = [{ kind: "building", id: "monument" }];
      city.hammerBasket = buildingProductionCost("monument") + 7;
      settleProduction(g.state, city);
      return city.hammerBasket;
    };
    expect(each()).toBe(7);
    expect(each("theTreatyPorts")).toBe(14);
  });

  it("behaviorRule barbariansPassive — the wild stops choosing this seat", () => {
    // **A rule held with no row naming it.** The user's card pass of 2026-09-03
    // cut Fixture 21 back to its conversion clause, so nothing in the
    // data turns this on today — and the verb that reads it is unchanged, which
    // is exactly what makes restoring the clause a JSON row rather than a change
    // to the wild's own module. It is therefore driven here through
    // `Player.timed`, an ordinary source of live effects, so the reading stays
    // pinned while the vocabulary waits for a card.
    const g = createGame({
      seed: 51,
      sizeName: "duel",
      players: [{ name: "Ada", color: "#d4502e", isHuman: true }],
      barbarians: true,
    });
    const wild = g.state.players.find((p) => p.barbarian)!;
    const mine = g.state.units.find((u) => u.ownerId === 0)!;
    const raider = createUnit(g.state, wild.id, "warrior", mine.col, mine.row);
    recomputeVisibility(g.state, wild.id);
    // The wild can see this seat's pieces, so it has a target — until the pact.
    expect(nearestTarget(g.state, wild, raider)).not.toBeNull();
    g.state.players[0]!.timed = [
      {
        card: "theFlyingMoney",
        effect: { kind: "rule", rule: "barbariansPassive" },
        expiresTurn: g.state.turn + 10,
      },
    ];
    bumpRevision(g.state);
    expect(nearestTarget(g.state, wild, raider)).toBeNull();
  });

  it("offerRider discoveryClaimAll — every option is paid, the chosen one first", () => {
    const g = game(41);
    const player = g.state.players[0]!;
    found(g.state, 0);
    player.statecraft.doctrines.push("theYearAndADay");
    bumpRevision(g.state);
    const gold = player.gold;
    const faith = player.faithPool;
    player.pendingDiscovery = {
      kind: "ruins",
      col: g.state.cities[0]!.col,
      row: g.state.cities[0]!.row,
      options: ["tradersHoard", "relicsOfTheOldFaith"],
    };
    const done = settleDiscovery(g.state, player, 0);
    // The settlement reported is still the card the player clicked.
    expect(done?.id).toBe("tradersHoard");
    // And both were paid.
    expect(player.gold).toBeGreaterThan(gold);
    expect(player.faithPool).toBeGreaterThan(faith);
  });

  it("effectAmplifier — Fixture 34 reaches into the luxury table", () => {
    const g = game(41);
    const city = found(g.state, 0);
    // A worked, improved luxury seam this city holds.
    const seam = ownedTiles(g.state, city).find(
      (tile) => tile.col !== city.col,
    )!;
    seam.resource = "silk";
    seam.improvement = "plantation";
    const before = explainHappiness(g.state, 0).find((line) =>
      line.source.startsWith("Silk"),
    );
    expect(before).toBeDefined();
    g.state.players[0]!.statecraft.doctrines.push("thePeaceOfLodi");
    bumpRevision(g.state);
    const after = explainHappiness(g.state, 0).find((line) =>
      line.source.startsWith("Silk"),
    );
    // +50% on the flat per-unique figure, floored per line.
    expect(after!.value).toBe(Math.floor((before!.value * 150) / 100));
  });

  it("metaRule and cityStat reach the two rules nothing else can", () => {
    const g = game(41);
    const city = found(g.state, 0);
    // A card that rewrites Statecraft's own rule.
    expect(sealTurnsFor(g.state, 0)).toBe(5);
    slot(g.state, 0, "commerceOpenMarket");
    expect(sealTurnsFor(g.state, 0)).toBe(2);
    // A card that rewrites what a city is worth to storm and how far it sees.
    // The **city's** source, which is the last at that hex: `sightSources` walks
    // units first and then cities, and the opening roster is standing on the
    // capital. A `.find` here would measure a warrior's eyes.
    const citySight = (): number => {
      const sources = sightSources(g.state, 0).filter(
        (source) =>
          source.tile.col === city.col && source.tile.row === city.row,
      );
      return sources[sources.length - 1]!.radius;
    };
    const sightBefore = citySight();
    slot(g.state, 0, "landSpeculation");
    expect(citySight()).toBe(sightBefore + 1);
  });
});

/**
 * **The levelling axe, and the skip** (user, 2026-09-04: *"no more upgrading
 * altogether, all cards are as is. Players are given an option to skip and
 * increase the rarity of their next draft"*).
 *
 * What stood here was the deepening ladder — an authored increment per row, a
 * ceiling, and a promise that an upgrade always changed something. All of it is
 * gone, and the promise this block holds in its place is the one the ruling
 * bought: **a card is what its row prints**, and a draft is take one or pass.
 *
 * Three things need pinning, and each is a way the other two could quietly stop
 * being true:
 *
 *   1. **the levels are gone from the reading** — no field, no clamp, no second
 *      face, and one description of a card wherever it is printed;
 *   2. **the draw is weighted and still guarantees the spread** — a rare card is
 *      rare among cards of its own office, and every hand of three still holds
 *      one military, one economic and one wildcard;
 *   3. **the pity is an absolute count** — a skip raises it, a pick zeroes it,
 *      nothing ticks it, and the hand a skip passed on is gone for good.
 */
describe("a card is what it prints", () => {
  it("carries no level, no ceiling and no second face anywhere in the table", () => {
    for (const id of ORDER_IDS) {
      const row = orderDef(id) as unknown as Record<string, unknown>;
      expect(row.upgrade, id).toBeUndefined();
      expect(row.maxLevel, id).toBeUndefined();
      expect(row.upgradable, id).toBeUndefined();
    }
    expect(
      (STATECRAFT as unknown as Record<string, unknown>).maxOrderLevel,
    ).toBeUndefined();
  });

  it("describes a card the same way however it is asked", () => {
    // `describeCard` took a level until 2026-09-04, and the offer printed a
    // "now/deepened" pair off it. One reading now, and it is the row's — the
    // effects first, in the vocabulary's own words, and whatever the row adds
    // beside them (an `onSlot` gift) after.
    expect(describeCard.length).toBe(1);
    for (const id of ORDER_IDS) {
      const said = describeCard(id);
      // Batch DS8: a card with a keyword prints the keyword first, and a
      // Scaler's counted lines are one sentence after it (`scalerShape`).
      // Every other row reads in the vocabulary's own words, as before.
      const keyword = orderKeyword(id);
      if (keyword !== null) expect(said[0], id).toEqual({ text: keywordMark(keyword), keyword });
      const shape = keyword === "scaler" ? scalerShape(orderDef(id).effects) : null;
      const effects =
        shape === null
          ? orderDef(id).effects
          : orderDef(id).effects.filter((_, at) => !shape.rows.includes(at));
      const body = said.slice((keyword === null ? 0 : 1) + (shape === null ? 0 : 1));
      // A card's clause links each kind of building it names (`markBuildingKinds`,
      // 2026-11-22), so the effects' own words are marked the same way here.
      const printed = describeEffects(effects).map((clause) => ({
        ...clause,
        text: markBuildingKinds(clause.text),
      }));
      expect(body.slice(0, printed.length), id).toEqual(printed);
    }
  });

});

describe("the draw is rarity-first", () => {
  /**
   * **Re-cut for the decks rework** (D1a). The describe that stood here pinned
   * the per-card weights of 2026-09-04 (4 · 2 · 1 inside the M/E/W spread) and
   * the pity added to them. The draw is rarity-first now — a rung at 60 / 30 /
   * 10, then a card within it — and the pity is a shift of those points; the
   * positions, the cadence, the odds within tolerance, the one-roll contract
   * and the pity's effect on a dealt hand are pinned in `decks.test.ts`. What
   * stays here is the shape of the table the old pins read.
   */
  it("reads the ratified odds off the table, and the pity beside them", () => {
    expect(STATECRAFT.rarityOdds).toEqual({ common: 60, uncommon: 30, rare: 10 });
    expect(STATECRAFT.skipPity).toEqual({ uncommon: 10, rare: 5 });
    expect("rarityWeights" in STATECRAFT).toBe(false);
  });

  it("moves the rare rung up with every pass, and floors common at nought", () => {
    // Strictly up while common still has points to give (four passes empty
    // it at 10 + 5 a pass), then the floor holds the shift where it is.
    let last = rarityDrawWeight("rare", 0);
    for (let skips = 1; skips <= 4; skips++) {
      const now = rarityDrawWeight("rare", skips);
      expect(now).toBeGreaterThan(last);
      last = now;
    }
    expect(rarityDrawWeight("common", 99)).toBe(0);
  });
});

describe("passing on a draft", () => {
  it("spends the hand, raises the pity, and blocks nothing afterwards", () => {
    const g = game();
    const player = g.state.players[0]!;
    const sc = player.statecraft;
    sc.pendingOrder = {
      options: ["theFieldMass", "theCountryFair", "dominionBloodedSpears"],
    };
    expect(statecraftBlocker(player)).toBe("an Order draft is waiting");
    expect(
      dispatch(g, { type: "skipOrderOffer", playerId: 0 } as Command).ok,
    ).toBe(true);
    // Gone, not re-dealt: an offer is drawn once and spent by a command, and a
    // pass is the second way to spend one.
    expect(sc.pendingOrder).toBeUndefined();
    expect(sc.orders).toEqual([]);
    expect(sc.orderSkips).toBe(1);
    expect(statecraftBlocker(player)).toBeNull();
  });

  it("counts consecutive passes and zeroes them on a pick", () => {
    const g = game();
    const sc = g.state.players[0]!.statecraft;
    for (let i = 1; i <= 3; i++) {
      sc.pendingOrder = { options: ["theFieldMass"] };
      dispatch(g, { type: "skipOrderOffer", playerId: 0 } as Command);
      expect(sc.orderSkips).toBe(i);
    }
    sc.pendingOrder = { options: ["theFieldMass"] };
    dispatch(g, {
      type: "chooseOrder",
      playerId: 0,
      optionIndex: 0,
    } as Command);
    expect(sc.orderSkips).toBe(0);
  });

  it("refuses a pass with no draft on the table, byte-identically", () => {
    const g = game();
    const before = snapshotState(g.state);
    const refused = dispatch(g, {
      type: "skipOrderOffer",
      playerId: 0,
    } as Command);
    expect(refused.ok).toBe(false);
    if (!refused.ok)
      expect(refused.error).toContain("no Statecraft draft to pass on");
    expect(snapshotState(g.state)).toEqual(before);
  });

  it("replays byte-identically through a pass", () => {
    // The determinism claim, end to end: the pass is in the log, the culture it
    // spent stays spent, and the hand it threw away never comes back.
    const play = (g: ReturnType<typeof game>): void => {
      const sc = g.state.players[0]!.statecraft;
      sc.pendingOrder = drawOrderOffer(g.state, g.state.players[0]!);
      dispatch(g, { type: "skipOrderOffer", playerId: 0 } as Command);
      sc.pendingOrder = drawOrderOffer(g.state, g.state.players[0]!);
      dispatch(g, {
        type: "chooseOrder",
        playerId: 0,
        optionIndex: 0,
      } as Command);
    };
    const a = game(31);
    const b = game(31);
    play(a);
    play(b);
    expect(snapshotState(a.state)).toEqual(snapshotState(b.state));
    expect(a.state.players[0]!.statecraft.orderSkips).toBe(0);
    expect(a.state.players[0]!.statecraft.orders).toHaveLength(1);
  });
});

// --- the master-list cut of 2026-08-28 --------------------------------------

/**
 * The rows the user rewrote in `docs/orders-and-doctrines.md`, and the shapes
 * they needed.
 *
 * One behavioural test per **new shape** — the register test above only proves a
 * shape is *named* by a row, and a shape that is named and unread is exactly the
 * failure the vocabulary exists to prevent — plus the printed sentence of every
 * changed row, because the doc's sentence *is* the card and a row whose effects
 * drifted from its words is a card that lies.
 */
describe("the master-list cut of 2026-08-28", () => {

  it("routeYields — the charter is a line in the caravan breakdown, not a multiplication after it", () => {
    const g = game();
    const from = found(g.state, 0);
    const to = foundCityAt(
      g.state,
      0,
      getTileAt(g.state.map, (from.col + 5) % g.state.map.width, from.row)!,
    );
    // Eight buildings, four per side: the 2026-09-03 nerf pays a yield per TWO
    // buildings, and this claim needs a base of 2/2 so the charter's 50% still
    // floors to something a line can carry.
    from.buildings.push(
      "market",
      "workshop",
      "barracks",
      "stoneWalls",
      "granary",
      "library",
      "monument",
      "festivalCourt",
    );
    bumpRevision(g.state);
    const before = foldRouteYield(explainRouteYieldBetween(g.state, from, to));
    playerById(g.state, 0)!.statecraft.government = "merchantLeague";
    bumpRevision(g.state);
    const after = explainRouteYieldBetween(g.state, from, to);
    // Rule 5: the extra is a line of the list the totals are the fold of.
    expect(after.some((line) => line.source.includes("cards"))).toBe(true);
    const paid = foldRouteYield(after);
    expect(paid.food).toBe(before.food + Math.floor((before.food * 50) / 100));
    expect(paid.production).toBe(
      before.production + Math.floor((before.production * 50) / 100),
    );
  });

  it("population within a city — the Republic pays each town for its own citizens", () => {
    const g = game();
    const city = found(g.state, 0);
    playerById(g.state, 0)!.statecraft.government = "republic";
    bumpRevision(g.state);
    city.population = 12;
    const line = explainCardCityYields(g.state, city).find(
      (l) => l.card === "republic",
    )!;
    expect(line.culture).toBe(2);
    // Empire-wide it would have been the realm's whole population; `within` is
    // what makes it this town's.
    expect(
      explainCardEmpireYields(g.state, 0).some((l) => l.card === "republic"),
    ).toBe(false);
  });
});

// --- the deferred halves the 2026-08-28 pass built --------------------------

/**
 * Six clauses that had shipped as `deferred:` sentences because the game had no
 * mechanism to say them, and now have one. Each is asserted where its fold
 * already lives — the treasury's ledger, a town's yields, a hex's breakdown, the
 * capture path — rather than through a second reading of the card.
 */
describe("the governments’ deferred halves, built", () => {
  /** Puts an empire under one government outright. Test scaffolding only. */
  function govern(state: GameState, playerId: number, id: string): void {
    playerById(state, playerId)!.statecraft.government = id as never;
    bumpRevision(state);
  }

  it("Tyranny gives back a share of the payroll, as its own labelled line", () => {
    const g = game(301);
    found(g.state, 0);
    // An army worth paying for. `explainUnitUpkeep` is the gross list and stays
    // gross — the rebate is a line beside it, not a discount inside it.
    for (let i = 0; i < 4; i++) createUnit(g.state, 0, "warrior", 3, 3);
    const gross = unitUpkeepTotal(g.state, 0);
    expect(gross).toBeGreaterThan(0);
    expect(explainUnitUpkeepRebate(g.state, 0)).toHaveLength(0);

    govern(g.state, 0, "tyranny");
    const rebate = explainUnitUpkeepRebate(g.state, 0);
    expect(rebate).toHaveLength(1);
    // Exact since batch X — a rebate is a yield line, not a price.
    expect(rebate[0]!.gold).toBe((gross * 30) / 100);
    // And it reaches the one list the treasury's figure is the fold of.
    const ledger = explainEmpireGold(g.state, 0);
    expect(ledger.some((line) => line.source.includes("Tyranny"))).toBe(true);
    expect(unitUpkeepTotal(g.state, 0)).toBe(gross);
  });

  it("a city mirror pays science equal to what the faith buildings supply", () => {
    // **No live row writes `city/mirror` since batch G1.** The old Curia was its
    // one row, and the user's new Curia raises the seated Civic cards instead.
    // The arm stays until the orchestrator rules on it, so this test lends the
    // old clause to The Curia for its length and hands it straight back.
    const mirror: CardEffect = {
      kind: "pays",
      where: "city",
      basis: "mirror",
      to: "science",
      from: "faith",
      category: "faith",
    };
    const curia = governmentDef("theCuria").effects as CardEffect[];
    curia.push(mirror);
    try {
      mirrorCase();
    } finally {
      curia.splice(curia.indexOf(mirror), 1);
    }
  });

  const mirrorCase = (): void => {
    const g = game(307);
    const city = found(g.state, 0);
    govern(g.state, 0, "theCuria");
    // Measured against the *same town under any other law*, so the shrine's own
    // science is on both sides of the comparison and what is left is the mirror.
    // The **flats**, not the staged figure: two laws are two writs, so the
    // empire stage differs between the two readings, and since batch X that
    // stage is no longer floored away (it used to be, which is the only reason
    // this comparison ever read as a bare addition).
    const under = (law: string): number => {
      govern(g.state, 0, law);
      return explainCity(g.state, city).flats.science;
    };
    // A granary is not a faith building: the clause reads the rows' own
    // category and their own faith, never the town's total.
    city.buildings.push("granary");
    bumpRevision(g.state);
    expect(under("theCuria")).toBe(under("chiefdom"));
    city.buildings.push("shrine");
    bumpRevision(g.state);
    const shrineFaith = buildingDef("shrine").faith ?? 0;
    expect(shrineFaith).toBeGreaterThan(0);
    expect(under("theCuria")).toBe(under("chiefdom") + shrineFaith);
  };
});

// --- the balance pass of 2026-08-31 -----------------------------------------

/**
 * The rows the user rebalanced in `docs/orders-and-doctrines.md` (the fold of
 * 83358c2), and the five members of the vocabulary they needed.
 *
 * Same discipline as the two passes above: **one behavioural test per new
 * member**, because the kind-level register only proves a *shape* is named by a
 * row — a `TileCondition` value or a `CountKind` that nobody reads would sail
 * straight through it — plus a register of its own naming exactly what this pass
 * declared, plus the printed sentence of every row that changed.
 */
describe("the balance pass of 2026-08-31", () => {

  it("connected — the road home is what a Public Bath makes a town content about", () => {
    // The re-cut of 2026-09-02's one new `CityScope`, and the one whose answer
    // is a fact about the *board between* two towns. It is the gold ledger's own
    // fill (`connectedCities`), so a road that stops paying coin stops paying
    // contentment in the same instant.
    const g = game(931);
    const capital = found(g.state, 0);
    const second = foundCityAt(
      g.state,
      0,
      getTileAt(g.state.map, capital.col + 4, capital.row)!,
    );
    const scope = { test: "connected" } as const;
    // The capital is always a connected town, with or without a road (the
    // user's ruling of 2026-12-19). `connectedCities` still leaves it out of
    // its own list, because the capital pays no connection gold.
    expect(cityScopeAdmits(g.state, capital, scope)).toBe(true);
    expect(cityScopeAdmits(g.state, second, scope)).toBe(false);

    // Pave the whole line between them and the fill reaches.
    for (let step = 1; step < 4; step++) {
      getTileAt(g.state.map, capital.col + step, capital.row)!.road = 0;
    }
    // A test that writes the board by hand announces it, as the game's writers do:
    // the scope's fill is remembered on the economy clock.
    bumpRevision(g.state);
    expect(cityScopeAdmits(g.state, second, scope)).toBe(true);
    expect(cityScopeAdmits(g.state, capital, scope)).toBe(true);

    // Satrapies cheered a joined town until batch TT1 cut it (`docs/flags.md`
    // (iiiiiii)). Holding the node folds nothing into `explainHappiness` now.
    const satrapies = (): number => {
      const line = explainHappiness(g.state, 0).find((entry) =>
        entry.source.startsWith("Technology · Satrapies"),
      );
      return line?.value ?? 0;
    };
    playerById(g.state, 0)!.techsResearched.push("theImperialPost");
    bumpRevision(g.state);
    expect(satrapies()).toBe(0);
    // The Public Bath reads the same scope for the town that holds it: one point
    // in the town the road reaches (one, not two, since batch TT1), and one in
    // the capital, which is a connected town since the ruling of 2026-12-19.
    const before = happinessOf(g.state, 0);
    second.buildings.push("publicBath");
    bumpRevision(g.state);
    expect(happinessOf(g.state, 0)).toBe(before + 1);
    capital.buildings.push("publicBath");
    bumpRevision(g.state);
    expect(happinessOf(g.state, 0)).toBe(before + 2);
    // Movable Type's shares moved onto the Printing House, for the town that
    // holds it: the node alone shares nothing, and the house shares in its own
    // town whether or not the road reaches it. Since the age IV build of
    // 2026-11-27 the house's one share is +10% culture.
    playerById(g.state, 0)!.techsResearched.push("movableType");
    bumpRevision(g.state);
    const shares = (city: City): { yield: string; percent: number }[] =>
      cityYieldPercents(g.state, city)
        .filter((line) => /Movable Type|Printing House/.test(line.source))
        .map((line) => ({ yield: line.yield, percent: line.percent }));
    expect(shares(second)).toEqual([]);
    expect(shares(capital)).toEqual([]);
    capital.buildings.push("printingHouse");
    bumpRevision(g.state);
    expect(shares(capital)).toEqual([{ yield: "culture", percent: 10 }]);
    expect(shares(second)).toEqual([]);
  });
});

// --- the playtest nerf batch of 2026-09-03 ----------------------------------

/**
 * The three rulings of the turn-75 playtest report (`docs/flags.md`, "Playtest
 * nerf batch"): two cards withdrawn and one narrowed.
 *
 * Same discipline as the passes above — a behavioural test per thing changed,
 * plus the member register, because the kind-level register cannot see a
 * `TileCondition` value: `anyFeature` is a *value inside* `tileYield`, a shape
 * that register already counts, so a list nobody wrote onto a row would be a
 * switch arm nothing reaches.
 */
describe("the playtest nerf batch of 2026-09-03", () => {

  it("reads the anyFeature list from a live row, and prints it in the card’s own words", () => {
    // The member register, narrowed to what this pass declared.
    const rows = [...GOVERNMENT_IDS, ...DOCTRINE_IDS, ...ORDER_IDS].map((id) =>
      cardDef(id),
    );
    expect(JSON.stringify(rows)).toContain('"test":"anyFeature"');
    // The describer says "or", because the list is alternatives — two adjectives
    // side by side would have read as both at once.
    expect(
      tileConditionWords({
        test: "anyFeature",
        features: ["forest", "jungle"],
      }),
    ).toBe("forest or jungle hex");
    expect(
      tileConditionWords({
        test: "all",
        of: [
          { test: "unimproved" },
          { test: "anyFeature", features: ["forest", "jungle"] },
        ],
      }),
    ).toBe("unimproved forest or jungle hex");
  });

  it("answers anyFeature off the hex’s own feature, and nothing else", () => {
    const g = game();
    const city = found(g.state, 0);
    const tile = getTileAt(g.state.map, city.col, city.row)!;
    const woods: TileCondition = {
      test: "anyFeature",
      features: ["forest", "jungle"],
    };
    for (const feature of ["forest", "jungle"] as const) {
      tile.feature = feature;
      expect(tileConditionHolds(tile, woods), feature).toBe(true);
    }
    for (const feature of ["none", "oasis", "floodplain"] as const) {
      tile.feature = feature;
      expect(tileConditionHolds(tile, woods), feature).toBe(false);
    }
    // An empty list admits nothing — a row that names no ground pays on none of
    // it, which is the reading that keeps a typo silent rather than universal.
    tile.feature = "forest";
    expect(tileConditionHolds(tile, { test: "anyFeature", features: [] })).toBe(
      false,
    );
  });
});

// --- the draw, after the 9/3 ruling -----------------------------------------

/**
 * The two halves of the 2026-09-03 draft ruling: the pool is the current
 * government's alone, and a hand of three or more shows one of each slot type.
 *
 * Both are claims about a *generator*, so every one of these sweeps rather than
 * draws once — a spread rule that holds on the first hand and not the fortieth
 * is the failure worth catching, and the deals are cheap.
 */
describe("the Order draft", () => {
  /**
   * **Re-cut for the decks rework** (D1a). The five pins that stood here were
   * the M/E/W spread's — one of every office in a hand of three, a legal hand
   * from a pool with no military left, the file-order shuffle, the plain draw
   * for a narrow hand — and the spread is retired: a hand is three positions
   * (the seat's two decks and the cadence's third), dealt rarity-first, in
   * position order. Those rules are pinned in `decks.test.ts`; what stays here
   * is the one claim both draws made and the one this file's bench can make.
   */
  it("deals the seat's own shelf and nothing behind it, and the same hand from the same state", () => {
    const a = game(41);
    const b = game(41);
    const seatA = playerById(a.state, 0)!;
    const seatB = playerById(b.state, 0)!;
    seatA.statecraft.drafts = 1;
    seatB.statecraft.drafts = 1;
    const hand = drawOrderOffer(a.state, seatA);
    expect(hand.options).toHaveLength(3);
    for (const id of hand.options) expect(deckPoolOf(a.state, seatA), id).toContain(id);
    expect(drawOrderOffer(b.state, seatB)).toEqual(hand);
  });
});

/**
 * **A card that opens a building says what the building does** — the
 * playthrough note of 2026-09-05 (`docs/flags.md`), which is a complaint about a
 * card that told a player the *name* of a thing and nothing else: "Unlocks the
 * Chapel." is a charter's whole ratified face, and a player deciding whether to
 * spend a slot on it could not know what a Chapel was.
 *
 * The composition is `describeBuildingRow`, the simulation's one reading of a
 * building row, and every claim below is about that being **one** describer: the
 * card face, the collection, the stamp's hover and the Compendium's shelf all
 * print it, so a re-cut building re-prints itself on all four in the same pass
 * and none of them can drift.
 */
describe("a charter carries the description of the building it opens", () => {
  /** Every card row that opens a building, whatever class it belongs to. */
  const OPENERS: { card: string; building: BuildingId }[] = [
    ...ORDER_IDS.flatMap((id) =>
      orderDef(id)
        .effects.filter((effect) => effect.kind === "unlocksBuilding")
        .map((effect) => ({ card: id as string, building: effect.building })),
    ),
    ...ORDER_IDS.flatMap((card) => {
      const building = orderDef(card).charter?.unlocks.building;
      return building && isBuildingId(building) ? [{ card, building }] : [];
    }),
    ...DOCTRINE_IDS.flatMap((id) =>
      doctrineDef(id)
        .effects.filter((effect) => effect.kind === "unlocksBuilding")
        .map((effect) => ({ card: id as string, building: effect.building })),
    ),
  ];

  it("finds every card that opens a building through an effect or a charter", () => {
    // The Senate Charter gives permanent access to the Assembly Hall when drafted.
    expect(OPENERS).toContainEqual({ card: "theSenateCharter", building: "assemblyHall" });
    expect(OPENERS).toHaveLength(13);
  });

  it("says every live clause the building’s own describer says", () => {
    for (const { card, building } of OPENERS) {
      const clauses = describeCard(card as never)
        .map((entry) => entry.text)
        // "unlocks the Assay House" — or "unlocks The Vizier's Hall", for a row
        // whose own name carries the article (batch S2, `theBuilding`).
        // "every devout city may buy with faith the Mosque (…), the Wat (…)" is
        // The House of Worship, which opens four bought rows in one sentence.
        .filter((text) => text.includes("unlocks ") || text.includes(" may buy with ") || text.startsWith("you may build ") || text.startsWith("you may buy "));
      // A card may open several rows (The House of Worship). A retired row
      // prints no mark, and that card opens one row, so it takes the first.
      const clause =
        clauses.find((text) => text.includes(`[[building:${building}|`)) ?? clauses[0];
      expect(clause, card).toBeDefined();
      // The building is **named as a keyword**, so a reader can open its page
      // from the card and the Compendium resolves the mark to a real entry. A
      // retired building has no page, so its name prints plain: the Keep, which
      // the retired Vigil Charter names, since Expansionist batch E0.
      if (buildingDef(building).retired === true) {
        expect(clause, card).not.toContain(`[[building:${building}|`);
      } else {
        expect(clause, card).toContain(`[[building:${building}|`);
      }
      // And every live clause of the row's own description is in the sentence,
      // word for word: the card does not paraphrase the building.
      const said = stripRefs(clause!);
      const row = describeBuildingRow(building).filter(
        (entry) => entry.deferred !== true,
      );
      expect(row.length, building).toBeGreaterThan(0);
      // The sentence that lists several bought rows says the cities and the
      // bank once, in its lead. So it leaves out each row's two sentences
      // about how and where it is bought, and the words for the row's own city.
      const listed = said.includes(" may buy with ");
      const ownCity = new RegExp(
        ` in (?:this city|every city with (?:a|an|the) ${buildingDef(building).name})$`,
      );
      for (const entry of row) {
        const text = stripRefs(entry.text);
        const purchase = /^it is bought with (.+) and never built$/.exec(text);
        if (said.startsWith("you may buy ") && purchase) {
          expect(said, card).toContain(` with ${purchase[1]}`);
          continue;
        }
        if (listed && (text.startsWith("it is bought with ") || text.startsWith("it may be raised only "))) continue;
        expect(said, `${card} → ${building}`).toContain(listed ? text.replace(ownCity, "") : text);
      }
      // A deferred half is printed struck through where it is printed, and
      // there is no striking half of a sentence — so it stays out of this one.
      for (const entry of describeBuildingRow(building)) {
        if (entry.deferred !== true) continue;
        expect(said, `${card} → ${building}`).not.toContain(
          stripRefs(entry.text),
        );
      }
      // Nothing leaks the mark's own syntax onto a surface (`stripRefs`, and
      // the sweep in `test/ui/keywords.test.ts`).
      expect(said, card).not.toContain("[[");
    }
  });

  it("composes the description without changing the card row", () => {
    const before = structuredClone(orderDef("theSenateCharter"));
    const clauses = describeCard("theSenateCharter").map(entry => stripRefs(entry.text));
    expect(clauses.some(text => text.includes(buildingDef("assemblyHall").name))).toBe(true);
    expect(orderDef("theSenateCharter")).toEqual(before);
  });

  it("reads the half of a building row that no card effect models", () => {
    // The eight fields `buildingEffects.ts` reads and the card vocabulary does
    // not: before this pass they reached a player only as prose in the row's own
    // `note`, or not at all. One row each, in the ledger's own terms.
    const words = (id: BuildingId): string =>
      describeBuildingRow(id)
        .map((entry) => stripRefs(entry.text))
        .join(" · ");
    expect(words("chapel")).toContain(
      "rites started in this city last 50% longer",
    );
    expect(words("assizeCourt")).toContain("15% less");
    expect(words("assayHouse")).toContain("Your gold buys 5.26% more in this city");
    expect(words("cistern")).toContain("beside fresh water");
    expect(words("almshouse")).toContain("bought with faith");
    expect(words("gildedHall")).toContain("bought with gold and never built");
    // And the flat voices lead it, because that is what a building mostly is.
    // Two since batch D took a quarter off the ordinary flats
    // (`docs/balance-turn.md` §4a); the jar's shape is now its growth rebate.
    expect(describeBuildingRow("granary")[0]!.text).toBe("+2 food");
  });

  it("describes every building row in the game, not only the charters’", () => {
    for (const id of BUILDING_IDS) {
      const said = describeBuildingRow(id);
      expect(said.length, id).toBeGreaterThan(0);
      for (const clause of said)
        expect(stripRefs(clause.text), id).not.toContain("[[");
    }
    // The ungated line a building pays on the ground it works is the row's own,
    // not a technology's gift — the Lighthouse's coin on water since the user's
    // tree pass of 2026-09-10 (`docs/flags.md` (uuu) mark 2: the light is what
    // brings the boats home, so the water line pays gold and the food is the
    // town's own).
    expect(
      describeBuildingRow("lighthouse").map((entry) => entry.text),
    ).toContain("+1 gold on every water hex");
    // Every ungated ground line a row pays is stated, naming the hexes it lands
    // on in the card describer's own words for that condition. A **gated** line
    // belongs to the node that hands it over and is announced there
    // (`techGifts`), so nothing here promises one before it exists.
    for (const id of BUILDING_IDS) {
      const said = describeBuildingRow(id)
        .map((entry) => stripRefs(entry.text))
        .join(" · ");
      for (const line of buildingDef(id).tileYields ?? []) {
        const ground = `on every ${stripRefs(tileConditionWords(line.on))}`;
        if (line.requiresTech === undefined) expect(said, id).toContain(ground);
        else expect(said, `${id} ← ${line.requiresTech}`).not.toContain(ground);
      }
    }
  });
});

// --- the remembered walk ----------------------------------------------------

/**
 * Batch 10 of `docs/bot-priorities.md` in tests, re-aimed by batch E3a.
 *
 * `liveEffects` is asked six figures of times a turn late in a game and answers
 * at most two distinct lists per instant, so since batch 10 it remembers one per
 * seat per state (`liveReading`). A memo is a promise about *when it is wrong*,
 * and every test here is one way of being wrong.
 *
 * **What changed.** Until E3a the promise was kept by a print of everything the
 * seat holds, re-read on every ask, plus a re-ask of every gate the build
 * consulted. E2 gave the simulation `GameState.revision` — raised by
 * `applyCommand` on every accepted command and once per end-of-turn phase — and
 * the promise is now the counter's: *a reading is taken at rest; whoever moves
 * the state moves the revision*. So each case below moves the world and then
 * says so, exactly as a command does, and the gate case is the one that used to
 * need a notebook and now needs nothing at all.
 */
describe("the remembered walk", () => {
  useCardEffectFixtures({ theFieldMass: { effects: [{ kind: "conditionRule", when: { test: "atWar" }, then: [{ kind: "pays", where: "empire", culture: 2 }] }] } });
  /** The lines one seat's law puts on the table, as plain strings. */
  function lawOf(state: GameState, playerId: number): string[] {
    return liveEffects(state, playerId).map(
      (entry) => `${entry.source} :: ${JSON.stringify(entry.effect)}`,
    );
  }

  it("hands the same list back twice, and a fresh one when a card is slotted", () => {
    const { state } = game();
    found(state, 0);
    // The memo actually memoises: two asks with nothing between them are the
    // same array, not two builds of it.
    expect(liveEffects(state, 0)).toBe(liveEffects(state, 0));
    const before = lawOf(state, 0);
    slot(state, 0, "theFieldMass");
    const after = lawOf(state, 0);
    expect(after.length).toBeGreaterThan(before.length);
    expect(after.slice(0, before.length)).toEqual(before);
  });

  it("holds one list per seat until the revision moves, and drops it when it does", () => {
    // The whole of the key, in one test: the state object, the revision, the
    // seat. A second seat is a second entry, not a second build of the first.
    const { state } = game();
    found(state, 0);
    const held = liveEffects(state, 0);
    expect(liveEffects(state, 1)).not.toBe(held);
    expect(liveEffects(state, 0)).toBe(held);
    bumpRevision(state);
    const fresh = liveEffects(state, 0);
    expect(fresh).not.toBe(held);
    // A fresh object, and the same answer: the memo is a cache and never a rule.
    expect(lawOf(state, 0)).toEqual(
      held.map((entry) => `${entry.source} :: ${JSON.stringify(entry.effect)}`),
    );
    expect(fresh).toBe(liveEffects(state, 0));
  });

  it("moves with an accepted command and stands still on a refused one", () => {
    // The counter is the simulation's own announcement, so the ordinary way a
    // list goes stale is a command — no bench, no bump, nothing hand-written.
    const g = game();
    found(g.state, 0);
    const held = liveEffects(g.state, 0);
    expect(
      dispatch(g, { type: "fortify", playerId: 0, unitId: 99_999 }).ok,
    ).toBe(false);
    expect(liveEffects(g.state, 0)).toBe(held);
    expect(
      dispatch(g, { type: "chooseResearch", playerId: 0, techId: "mining" }).ok,
    ).toBe(true);
    expect(liveEffects(g.state, 0)).not.toBe(held);
  });

  it("drops a rite the turn it runs out", () => {
    const { state } = game();
    found(state, 0);
    const seat = playerById(state, 0)!;
    seat.timed = [
      {
        card: "riteOfPlenty",
        effect: { kind: "happiness", amount: 2 },
        expiresTurn: state.turn + 1,
      },
    ];
    bumpRevision(state);
    // One turn is left, and the label says "1 turn left".
    expect(lawOf(state, 0).some((line) => line.includes("turn left"))).toBe(
      true,
    );
    // An expiry is a comparison, never a countdown — so the turn moving is the
    // whole of what changes. In a real game the turn moves inside a phase and
    // the phase raises the counter; here the bench raises it.
    state.turn += 1;
    bumpRevision(state);
    expect(lawOf(state, 0).some((line) => /turns? left/.test(line))).toBe(
      false,
    );
  });

  it("drops a legacy the turn it is revoked", () => {
    const { state } = game();
    found(state, 0);
    const seat = playerById(state, 0)!;
    seat.legacies.push({ id: "imhotep", age: 1 });
    bumpRevision(state);
    expect(lawOf(state, 0).some((line) => line.includes("Imhotep"))).toBe(true);
    // Revocation is a marking, never a deletion: the record stays in spend
    // order and the flag is the whole of the reading side.
    seat.legacies[0]!.revoked = true;
    bumpRevision(state);
    expect(lawOf(state, 0).some((line) => line.includes("Imhotep"))).toBe(
      false,
    );
  });

  it("follows a gate that flipped with none of its own inputs changing", () => {
    const { state } = game();
    found(state, 0);
    // The Banner-Call pays while you are at war, and `state.wars` is nothing
    // the walk itself reads — it is reached through `empireConditionHolds`, off
    // a meter's own reading of the board. This was the case no print could
    // cover and the reason a build used to write down every gate it opened; the
    // counter covers it for nothing, because a meter that moved moved because
    // the board did.
    slot(state, 0, "theFieldMass");
    const atWar = lawOf(state, 0);
    expect(atWar.some((line) => line.includes(orderDef("theFieldMass").name))).toBe(true);
    closeWar(state, 0, 1);
    bumpRevision(state);
    const atPeace = lawOf(state, 0);
    expect(atPeace.some((line) => line.includes("Banner-Call"))).toBe(false);
    openWar(state, 0, 1);
    bumpRevision(state);
    expect(lawOf(state, 0)).toEqual(atWar);
  });

  it("follows a wonder to the empire that takes the town it stands in", () => {
    const { state } = game();
    const city = found(state, 0)!;
    city.buildings.push("theOracle");
    bumpRevision(state);
    state.wonders.push({
      building: "theOracle",
      playerId: 0,
      cityId: city.id,
      turn: state.turn,
    });
    bumpRevision(state);
    const held = lawOf(state, 0);
    expect(held.some((line) => line.startsWith("Wonder"))).toBe(true);
    expect(lawOf(state, 1).some((line) => line.startsWith("Wonder"))).toBe(
      false,
    );
    // Pay follows the stones. The claim register never moves, so the walk's
    // reading of it is the owning town's `buildings`, town by town.
    city.ownerId = 1;
    bumpRevision(state);
    expect(lawOf(state, 0).some((line) => line.startsWith("Wonder"))).toBe(
      false,
    );
    expect(lawOf(state, 1).some((line) => line.startsWith("Wonder"))).toBe(
      true,
    );
  });

  it("keeps the memo out of the snapshot, and out of the next game", () => {
    const { state } = game();
    found(state, 0);
    const clean = snapshotState(state);
    void liveEffects(state, 0);
    void liveEffects(state, 1);
    // A cache that reached the snapshot would not be a cache, it would be a
    // rule — `snapshotState` is `JSON.stringify(state)` and every replay in the
    // suite compares it byte for byte.
    expect(snapshotState(state)).toBe(clean);
    // And it is keyed on the state object, so a second game of the same seed
    // reads its own board rather than the first one's answers — two boards at
    // the same revision are still two boards.
    const other = game().state;
    found(other, 0);
    expect(other.revision).toBe(state.revision);
    expect(liveEffects(other, 0)).not.toBe(liveEffects(state, 0));
    expect(lawOf(other, 0)).toEqual(lawOf(state, 0));
  });
});

describe("the memo’s key", () => {
  /**
   * The simulation's own text, read through Vite's raw glob — `cities.ts`'s
   * mid-turn refresh register one file over takes the same reading, and for the
   * same reason: this project has no node typings.
   */
  const SIM_SOURCE = import.meta.glob(
    ["../../src/sim/*.ts", "../../src/sim/*/*.ts"],
    {
      query: "?raw",
      import: "default",
      eager: true,
    },
  ) as Record<string, string>;

  const statecraftSource = (): string => {
    // The evaluator's own file since batch E3b split the module along its
    // layers; `statecraft.ts` is now the index that re-exports the three, and
    // `liveReading` lives with the walk it remembers.
    const key = Object.keys(SIM_SOURCE).find((path) =>
      path.endsWith("/statecraft/evaluator.ts"),
    )!;
    return SIM_SOURCE[key]!;
  };

  /** One function's body, comments stripped — a docblock is not a reading. */
  function bodyOf(name: string): string {
    const text = statecraftSource();
    const from = text.indexOf(`function ${name}(`);
    expect(`${name} found`).toBe(
      from === -1 ? `${name} missing` : `${name} found`,
    );
    const end = text.indexOf("\n}", from);
    return text
      .slice(from, end === -1 ? undefined : end)
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .map((line) => line.replace(/\/\/.*$/, ""))
      .join("\n");
  }

  it("keys the law on the board’s own revision", () => {
    // The whole of §3c, in one reading: the memo compares two integers and an
    // object identity, and nothing else. A walk of the seat's holdings in here
    // would be the print come back.
    const body = bodyOf("liveReading");
    expect(body).toMatch(/LIVE_MEMO\.get\(state\)/);
    expect(body).toMatch(/slate\.revision !== state\.revision/);
  });

  it("has no print of the walk’s inputs left in the file", () => {
    // `livePrint`, `printsAgree`, `gatesAgree` and the `asked` notebook they
    // needed are gone rather than unused — a second answer to "is this list
    // still true" is a second thing to keep in step with the walk.
    //
    // The *code*, not the prose: `liveReading`'s own docblock names all three,
    // because a docblock that cannot say what a thing used to be cannot explain
    // why it went.
    const code = statecraftSource()
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .map((line) => line.replace(/\/\/.*$/, ""))
      .join("\n");
    for (const name of [
      "livePrint",
      "printsAgree",
      "gatesAgree",
      "AskedCondition",
    ]) {
      expect(`${name}: ${code.includes(name)}`).toBe(`${name}: false`);
    }
  });

  it("keeps the cut and the open reading in separate slots", () => {
    // Two readings of one seat: an empire being *asked about* has every gated
    // clause closed (the module docblock's cut), and an empire being paid does
    // not. One slot for both would answer a meter with the law and the law with
    // the meter's answer.
    expect(bodyOf("liveReading")).toMatch(/conditionDepth > 0/);
  });
});

// --- the engine shapes (batch A of `docs/fewer-things-plan.md`) --------------

/**
 * The seven shapes `docs/history/fewer-things.md` §4 and `docs/history/tech-gifts.md` §7 ruled,
 * proved by **fixtures** rather than by rows.
 *
 * No live card uses any of them — the rows are batches D through F — which is
 * the batch's own acceptance ("byte-identical: no row uses a shape yet") and the
 * reason every test here writes its own card. The fixtures are written by
 * swapping a real Order's `effects` for the length of one test and putting them
 * back, which is the only honest way to exercise the *slot* path: a periodic
 * card's clock lives on its chair, and a chair only ever holds a real row.
 */
describe("the engine shapes", () => {
  useCardEffectFixtures({ theSpiritsOfPlace: { effects: [{ kind: "pays", where: "hex", on: { test: "yields", yield: "faith" }, faith: 1 }] } });
  /** Runs `body` with these Orders wearing these effects, and puts them back. */
  function withCards(
    rows: readonly (readonly [OrderId, CardEffect[]])[],
    body: () => void,
  ): void {
    const held = rows.map(([id]) => [id, orderDef(id).effects] as const);
    try {
      for (const [id, effects] of rows) {
        (orderDef(id) as { effects: CardEffect[] }).effects = effects;
      }
      body();
    } finally {
      for (const [id, effects] of held) {
        (orderDef(id) as { effects: CardEffect[] }).effects =
          effects as CardEffect[];
      }
    }
  }

  /** Seats a card in the government's own chair `index`, sealed and free. */
  function seat(
    state: GameState,
    playerId: number,
    index: number,
    id: OrderId,
  ): void {
    const sc = playerById(state, playerId)!.statecraft;
    grant(sc, id);
    sc.slots[index] = { card: id, sealedUntil: state.turn };
    bumpRevision(state);
  }

  // --- 1. the amplifier by voice --------------------------------------------

  it("pays the additive amplifier once per line instance, and says how many lines", () => {
    withCards(
      [
        [
          "theHearthFire",
          [
            { kind: "pays", where: "city", food: 2 },
            { kind: "pays", where: "city", food: 5 },
          ],
        ],
        [
          "theTempleOfTheMuses",
          [{ kind: "cardYieldAmplifier", yield: "food", amount: 1 }],
        ],
      ],
      () => {
        const g = game();
        const city = found(g.state, 0);
        seat(g.state, 0, 0, "theHearthFire");
        seat(g.state, 0, 1, "theTempleOfTheMuses");
        const lines = explainCardCityYields(g.state, city);
        // Two food-paying lines on the other card, so the engine pays twice —
        // per line instance, which is the whole of what "additive" bought.
        const engine = lines.find((line) => line.card === "theTempleOfTheMuses")!;
        expect(engine.food).toBe(2);
        expect(engine.source).toContain("2 lines");
        expect(foldCardYields(lines).food).toBe(2 + 5 + 2);
      },
    );
  });

  it("never amplifies its own card, nor anything that is not an Order", () => {
    withCards(
      [
        [
          "theHearthFire",
          [
            { kind: "pays", where: "city", food: 4 },
            { kind: "cardYieldAmplifier", yield: "food", amount: 3 },
          ],
        ],
      ],
      () => {
        const g = game();
        const city = found(g.state, 0);
        seat(g.state, 0, 0, "theHearthFire");
        // A line of the same card, and a line of something that is not an Order
        // at all (an empire-timed effect labelled with the government).
        playerById(g.state, 0)!.timed = [
          {
            card: STARTING_GOVERNMENT,
            effect: { kind: "pays", where: "city", food: 6 },
            expiresTurn: g.state.turn + 50,
          },
        ];
        bumpRevision(g.state);
        const lines = explainCardCityYields(g.state, city);
        expect(lines.some((line) => line.source.includes("line"))).toBe(false);
        expect(foldCardYields(lines).food).toBe(4 + 6);
      },
    );
  });

  it("takes the multiplicative variant off what the other card printed", () => {
    withCards(
      [
        ["theHearthFire", [{ kind: "pays", where: "city", faith: 9 }]],
        [
          "theTempleOfTheMuses",
          [{ kind: "cardYieldAmplifier", yield: "faith", percent: 50 }],
        ],
      ],
      () => {
        const g = game();
        const city = found(g.state, 0);
        seat(g.state, 0, 0, "theHearthFire");
        seat(g.state, 0, 1, "theTempleOfTheMuses");
        const lines = explainCardCityYields(g.state, city);
        // Exact since batch X: half of nine is four and a half.
        expect(lines.find((line) => line.card === "theTempleOfTheMuses")!.faith).toBe(4.5);
      },
    );
  });

  it("reaches the ground hex by hex, and the empire once", () => {
    withCards(
      [
        [
          "theHearthFire",
          [
            {
              kind: "pays",
              where: "hex",
              on: { test: "hasResource" },
              food: 1,
            },
            { kind: "pays", where: "empire", gold: 3 },
          ],
        ],
        ["theTempleOfTheMuses", [{ kind: "cardYieldAmplifier", yield: "all", amount: 1 }]],
      ],
      () => {
        const g = game();
        found(g.state, 0);
        seat(g.state, 0, 0, "theHearthFire");
        seat(g.state, 0, 1, "theTempleOfTheMuses");
        // One more line on the ground, on the *same* condition — so the helping
        // lands on every resource hex, which is the user's own reason for
        // additive being the default.
        const ground = cardTileLines(g.state, 0);
        const helping = ground.find((line) => line.card === "theTempleOfTheMuses")!;
        expect(helping.on).toEqual({ test: "hasResource" });
        expect(helping.food).toBe(1);
        // And once, in the empire's books.
        const empire = explainCardEmpireYields(g.state, 0);
        expect(empire.find((line) => line.card === "theTempleOfTheMuses")!.gold).toBe(1);
      },
    );
  });

  it("keeps a scoped amplifier out of the empire fold and off the ground", () => {
    withCards(
      [
        [
          "theHearthFire",
          [
            { kind: "pays", where: "empire", gold: 3 },
            {
              kind: "pays",
              where: "hex",
              on: { test: "hills" },
              production: 1,
            },
          ],
        ],
        [
          "theTempleOfTheMuses",
          [
            {
              kind: "cardYieldAmplifier",
              yield: "all",
              amount: 1,
              scope: { test: "capital" },
            },
          ],
        ],
      ],
      () => {
        const g = game();
        const city = found(g.state, 0);
        seat(g.state, 0, 0, "theHearthFire");
        seat(g.state, 0, 1, "theTempleOfTheMuses");
        // An empire line lands in no town, and the ground pass holds no town —
        // both stated cuts on the shape.
        expect(
          explainCardEmpireYields(g.state, 0).some(
            (line) => line.card === "theTempleOfTheMuses",
          ),
        ).toBe(false);
        expect(
          cardTileLines(g.state, 0).some((line) =>
            line.source.includes("Choir"),
          ),
        ).toBe(false);
        void city;
      },
    );
  });

  it("does reach the capital’s own ledger, and says which town it landed in", () => {
    withCards(
      [
        ["theHearthFire", [{ kind: "pays", where: "city", gold: 2 }]],
        [
          "theTempleOfTheMuses",
          [
            {
              kind: "cardYieldAmplifier",
              yield: "gold",
              amount: 1,
              scope: { test: "capital" },
            },
          ],
        ],
      ],
      () => {
        const g = game();
        const city = found(g.state, 0);
        seat(g.state, 0, 0, "theHearthFire");
        seat(g.state, 0, 1, "theTempleOfTheMuses");
        const paid = explainCardCityYields(g.state, city).find(
          (line) => line.card === "theTempleOfTheMuses",
        )!;
        expect(paid.gold).toBe(1);
        expect(paid.source).toContain("capital");
      },
    );
  });

  // --- 2. the building percent, and `appliedLast` ----------------------------

  it("raises a class of buildings, and takes the doubler over what the first share left", () => {
    withCards(
      [
        [
          "theHearthFire",
          [{ kind: "buildingYieldPercent", pays: "faith", percent: 50 }],
        ],
        [
          "theTempleOfTheMuses",
          [
            {
              kind: "buildingYieldPercent",
              pays: "faith",
              percent: 100,
              appliedLast: true,
            },
          ],
        ],
      ],
      () => {
        const g = game();
        const city = found(g.state, 0);
        city.buildings.push("altar");
        bumpRevision(g.state);
        seat(g.state, 0, 0, "theHearthFire");
        seat(g.state, 0, 1, "theTempleOfTheMuses");
        const lines = explainCardBuildingYields(g.state, city);
        // The Temple pays 2 faith. The ordinary share is half of that; the
        // doubler is taken over 2 + 1, which is the ruling ("applies to total
        // yields, including from other effects").
        expect(lines.map((line) => [line.source, line.faith])).toEqual([
          [`Order · ${orderDef("theHearthFire").name}`, 1],
          [`Order · ${orderDef("theTempleOfTheMuses").name}`, 3],
        ]);
      },
    );
  });

  it('reads "a faith building" as a row that pays faith, and a category as what it is for', () => {
    withCards(
      [
        [
          "theHearthFire",
          [{ kind: "buildingYieldPercent", category: "science", percent: 100 }],
        ],
      ],
      () => {
        const g = game();
        const city = found(g.state, 0);
        city.buildings.push("library", "altar");
        bumpRevision(g.state);
        city.population = 4;
        seat(g.state, 0, 0, "theHearthFire");
        const lines = explainCardBuildingYields(g.state, city);
        // Only the Library supplies science. It pays three flat and, since
        // 2026-12-21, one more for its four citizens, so doubling it adds four.
        expect(lines).toHaveLength(1);
        expect(lines[0]!.science).toBe(4);
        expect(lines[0]!.faith).toBe(0);
      },
    );
  });

  // --- 3. the `yields` tile test ---------------------------------------------

  it("asks what a hex is worth off the breakdown the caller built, and nothing else", () => {
    const g = game();
    const tile = getTileAt(
      g.state.map,
      g.state.units[0]!.col,
      g.state.units[0]!.row,
    )!;
    const on: TileCondition = { test: "yields", yield: "faith" };
    expect(tileConditionHolds(tile, on, () => ({ faith: 1 }))).toBe(true);
    expect(tileConditionHolds(tile, on, () => ({ faith: 0 }))).toBe(false);
    // A caller with nothing to hand in answers no — the stated bargain.
    expect(tileConditionHolds(tile, on)).toBe(false);
  });

  it("reads a belief’s faith on the hex — the asking lines land after the paying ones", () => {
    // The user, 2026-09-07: "+1 faith on every hex that gives faith isn't
    // applying correctly to my desert tiles that have +1 faith from my
    // religion." The Sacred Ground pays on what the hex already pays; the
    // Desert Fathers put the faith there. Both are lines in one fold, and the
    // fold used to take its reading before either had spoken.
    const g = game();
    const city = found(g.state, 0);
    const player = playerById(g.state, 0)!;
    const tile = getTileAt(
      g.state.map,
      (city.col + 1) % g.state.map.width,
      city.row,
    )!;
    tile.terrain = "desert";
    tile.hills = false;
    tile.feature = "none";
    delete tile.resource;
    delete tile.improvement;
    // Bare desert, nothing held: no faith, and The Sacred Ground alone has
    // nothing to pay on.
    slot(g.state, 0, "theSpiritsOfPlace");
    expect(
      explainTileYield(tile, yieldContextFor(g.state, 0)).some(
        (l) => l.faith > 0,
      ),
    ).toBe(false);
    // The belief lands first, the Order reads it: two faith, two named lines.
    player.pantheon.beliefs.push("desertFathers");
    bumpRevision(g.state);
    const lines = explainTileYield(tile, yieldContextFor(g.state, 0));
    const faith = lines.reduce((sum, l) => sum + l.faith, 0);
    expect(faith).toBe(2);
    expect(
      lines.some(
        (l) =>
          l.source.includes(orderDef("theSpiritsOfPlace").name) && l.faith === 1,
      ),
    ).toBe(true);
    // The asking line is the one the fold holds back; the paying line is not.
    expect(tileConditionReadsFold({ test: "yields", yield: "faith" })).toBe(
      true,
    );
    expect(tileConditionReadsFold({ test: "terrain", terrain: "desert" })).toBe(
      false,
    );
    expect(
      tileConditionReadsFold({
        test: "all",
        of: [
          { test: "terrain", terrain: "desert" },
          { test: "yields", yield: "faith" },
        ],
      }),
    ).toBe(true);
  });

  // --- 4. the slot-position reader -------------------------------------------

  it("keeps the slots array and the layout in one order, index for index", () => {
    const g = game();
    const player = playerById(g.state, 0)!;
    const sc = player.statecraft;
    expect(slotTypesOf(sc)).toHaveLength(sc.slots.length);
    // Since batch DS9 the chiefdom's three chairs are all Wildcard chairs.
    expect(slotTypesOf(sc)).toEqual(["wildcard", "wildcard", "wildcard"]);
    // **Typed chairs again** (batch C2): the Council of Elders' chairs are
    // Military, Economic, Economic, Civic and Wildcard, index for index, so a
    // position counted within a type counts that type's chairs only, and a
    // position with no type named counts every chair.
    sc.government = "councilOfElders";
    sc.slots = slotLayout("councilOfElders").map(() => null);
    bumpRevision(g.state);
    expect(slotTypesOf(sc)).toEqual(["military", "economic", "economic", "civic", "wildcard"]);
    seat(g.state, 0, 4, "theHearthFire");
    expect(orderAtSlotPosition(player, 5)).toBe("theHearthFire");
    expect(orderAtSlotPosition(player, 1, "wildcard")).toBe("theHearthFire");
    expect(orderAtSlotPosition(player, 2, "wildcard")).toBeNull();
    expect(orderAtSlotPosition(player, 1, "economic")).toBeNull();
    expect(orderAtSlotPosition(player, 1, "military")).toBeNull();
    expect(orderAtSlotPosition(player, 1)).toBeNull();
    expect(orderAtSlotPosition(player, 9)).toBeNull();
    // A chair past the government's mix (a leader's, a card's) is a Wildcard
    // chair, appended after the government's own.
    sc.slots.push(null);
    expect(slotTypesOf(sc)).toEqual(["military", "economic", "economic", "civic", "wildcard", "wildcard"]);
    expect(orderAtSlotPosition(player, 1, "wildcard")).toBe("theHearthFire");
  });

  it("pays the Order in the second chair twice over", () => {
    // D1a: no chair has a flavour, so the position card names a position of
    // the whole council — the second chair — and the engine is unchanged.
    withCards(
      [
        ["theHearthFire", [{ kind: "pays", where: "city", food: 3, gold: 2 }]],
        [
          "theTempleOfTheMuses",
          [{ kind: "slotPosition", position: 2, factor: 2 }],
        ],
      ],
      () => {
        const g = game();
        const city = found(g.state, 0);
        seat(g.state, 0, 1, "theHearthFire");
        seat(g.state, 0, 0, "theTempleOfTheMuses");
        const lines = explainCardCityYields(g.state, city);
        const again = lines.find((line) => line.card === "theTempleOfTheMuses")!;
        expect([again.food, again.gold]).toEqual([3, 2]);
        expect(again.source).toContain(orderDef("theHearthFire").name);
      },
    );
  });

  // --- 5. the periodic occasion and its shortener ----------------------------

  it("stamps an absolute turn, fires on it, and re-stamps — nothing ticks", () => {
    withCards(
      [
        [
          "theHearthFire",
          [{ kind: "periodic", everyTurns: 5, pays: "gold", amount: 10 }],
        ],
      ],
      () => {
        const g = game();
        found(g.state, 0);
        const player = playerById(g.state, 0)!;
        seat(g.state, 0, 0, "theHearthFire");
        g.state.turn = 1;
        const gold = player.gold;
        runPeriodicBoons(g.state);
        // The first phase after the placing stamps and pays nothing.
        expect(player.statecraft.slots[0]!.nextFiresTurn).toBe(6);
        expect(player.statecraft.slots[0]!.firePeriod).toBe(5);
        expect(player.gold).toBe(gold);
        g.state.turn = 5;
        runPeriodicBoons(g.state);
        expect(player.gold).toBe(gold);
        g.state.turn = 6;
        runPeriodicBoons(g.state);
        expect(player.gold).toBe(gold + 10);
        expect(player.statecraft.slots[0]!.nextFiresTurn).toBe(11);
      },
    );
  });

  it("sizes a boon by a count, and refuses to feed itself off the empire’s books", () => {
    withCards(
      [
        [
          "theHearthFire",
          [
            {
              kind: "periodic",
              everyTurns: 2,
              pays: "faith",
              count: "cities",
              amount: 3,
            },
          ],
        ],
        [
          "theTempleOfTheMuses",
          [
            {
              kind: "periodic",
              everyTurns: 2,
              pays: "faith",
              count: "empireYield",
              voice: "production",
              amount: 1,
            },
          ],
        ],
      ],
      () => {
        const g = game();
        found(g.state, 0);
        const player = playerById(g.state, 0)!;
        seat(g.state, 0, 0, "theHearthFire");
        g.state.turn = 1;
        runPeriodicBoons(g.state);
        g.state.turn = 3;
        const faith = player.faithPool;
        runPeriodicBoons(g.state);
        expect(player.faithPool).toBe(faith + 3);
        // The ledger count: it reads the books, and reading the books reads the
        // cards, so the cut is what keeps it from being a loop with no answer.
        seat(g.state, 0, 1, "theTempleOfTheMuses");
        g.state.turn = 4;
        runPeriodicBoons(g.state);
        g.state.turn = 6;
        const before = player.faithPool;
        runPeriodicBoons(g.state);
        expect(player.faithPool - before).toBe(
          3 +
            Math.max(
              0,
              Math.floor(foldEmpireRates(g.state, 0).productionPerTurn ?? 0),
            ),
        );
      },
    );
  });

  it("rides on the calendar for a card that has no chair", () => {
    const g = game();
    found(g.state, 0);
    const player = playerById(g.state, 0)!;
    player.timed = [
      {
        card: STARTING_GOVERNMENT,
        effect: { kind: "periodic", everyTurns: 4, pays: "science", amount: 7 },
        expiresTurn: 999,
      },
    ];
    bumpRevision(g.state);
    g.state.turn = 7;
    bumpRevision(g.state);
    const banked = player.sciencePool;
    runPeriodicBoons(g.state);
    expect(player.sciencePool).toBe(banked);
    g.state.turn = 8;
    bumpRevision(g.state);
    runPeriodicBoons(g.state);
    expect(player.sciencePool).toBe(banked + 7);
  });

  it("composes a boon’s riders into one printed figure before it is banked", () => {
    withCards(
      [
        [
          "theHearthFire",
          [{ kind: "periodic", everyTurns: 2, pays: "gold", amount: 10 }],
        ],
        [
          "theTempleOfTheMuses",
          [
            {
              kind: "windfallRider",
              occasion: "periodic",
              percent: 100,
            } as CardWindfallRiderEffect,
          ],
        ],
      ],
      () => {
        const g = game();
        found(g.state, 0);
        const player = playerById(g.state, 0)!;
        seat(g.state, 0, 0, "theHearthFire");
        seat(g.state, 0, 1, "theTempleOfTheMuses");
        g.state.turn = 1;
        runPeriodicBoons(g.state);
        g.state.turn = 3;
        const gold = player.gold;
        runPeriodicBoons(g.state);
        expect(player.gold).toBe(gold + 20);
      },
    );
  });

  // --- 6. the city renown percent -------------------------------------------

  it("adds a share of one town’s own trickle, naming no family", () => {
    const g = game();
    const city = found(g.state, 0);
    city.buildings.push("library", "market");
    bumpRevision(g.state);
    const plain = foldRenown(explainCityRenown(city));
    const raised = explainCityRenown(city, [
      { source: "Heroic Epic", percent: 50 },
    ]);
    expect(foldRenown(raised)).toBe(plain + Math.floor((plain * 50) / 100));
    expect(raised[raised.length - 1]!.family).toBeNull();
    // A share of nothing is no line at all.
    expect(explainCityRenown(city, [{ source: "X", percent: 0 }])).toHaveLength(
      2,
    );
  });

  it("reads the share off a card, through the empire’s own ledger", () => {
    withCards(
      [["theHearthFire", [{ kind: "cityRenownPercent", percent: 100 }]]],
      () => {
        const g = game();
        const city = found(g.state, 0);
        city.buildings.push("library");
        bumpRevision(g.state);
        const before = foldRenown(explainRenown(g.state, 0));
        seat(g.state, 0, 0, "theHearthFire");
        expect(foldRenown(explainRenown(g.state, 0))).toBe(before + 1);
      },
    );
  });

  // --- 7. yields on the route itself -----------------------------------------

  it("puts a card’s yields on the caravan, where a doubler can find them", () => {
    withCards(
      [
        [
          "theHearthFire",
          [{ kind: "pays", where: "route", food: 1, production: 2 }],
        ],
      ],
      () => {
        const g = game();
        const from = found(g.state, 0);
        const to = foundCityAt(
          g.state,
          0,
          getTileAt(g.state.map, (from.col + 5) % g.state.map.width, from.row)!,
        );
        const before = foldRouteYield(
          explainRouteYieldBetween(g.state, from, to),
        );
        seat(g.state, 0, 0, "theHearthFire");
        const after = foldRouteYield(
          explainRouteYieldBetween(g.state, from, to),
        );
        expect(after.food).toBe(before.food + 1);
        expect(after.production).toBe(before.production + 2);
        // And the multiplier finds it: the line is on the route *before* the
        // amplifier reads the fold, which is the whole grammar of the pass.
        playerById(g.state, 0)!.statecraft.government = "merchantLeague";
        bumpRevision(g.state);
        const doubled = foldRouteYield(
          explainRouteYieldBetween(g.state, from, to),
        );
        expect(doubled.production).toBe(
          after.production + Math.floor((after.production * 50) / 100),
        );
      },
    );
  });

  it("narrows a route line to the town the caravan left", () => {
    withCards(
      [
        [
          "theHearthFire",
          [
            {
              kind: "pays",
              where: "route",
              gold: 4,
              origin: { test: "hasBuilding", building: "market" },
            },
          ],
        ],
      ],
      () => {
        const g = game();
        const from = found(g.state, 0);
        const to = foundCityAt(
          g.state,
          0,
          getTileAt(g.state.map, (from.col + 5) % g.state.map.width, from.row)!,
        );
        seat(g.state, 0, 0, "theHearthFire");
        const shut = foldRouteYield(
          explainRouteYieldBetween(g.state, from, to),
        );
        from.buildings.push("market");
        bumpRevision(g.state);
        const open = foldRouteYield(
          explainRouteYieldBetween(g.state, from, to),
        );
        // The market itself pays a caravan nothing in gold, so the whole
        // difference is the card's line.
        expect(open.gold - shut.gold).toBe(4);
      },
    );
  });

  // --- 8. the reroll tally ----------------------------------------------------

  it("counts the rerolls this chair has watched, and nought until batch C1 writes one", () => {
    const g = game();
    seat(g.state, 0, 0, "theHearthFire");
    const sc = playerById(g.state, 0)!.statecraft;
    const probe: CardEffect = {
      kind: "pays",
      where: "empire",
      basis: "count",
      to: "faith",
      amount: 1,
      count: "rerollsWhileSlotted",
    };
    expect(countOf(g.state, 0, "theHearthFire", probe as never)).toBe(0);
    sc.slots[0]!.rerollsSeen = 3;
    expect(countOf(g.state, 0, "theHearthFire", probe as never)).toBe(3);
    // The counter belongs to the chair: benching the card ends the watch.
    sc.slots[0] = null;
    bumpRevision(g.state);
    expect(countOf(g.state, 0, "theHearthFire", probe as never)).toBe(0);
  });

  it("counts buildings across two categories at once", () => {
    const g = game();
    const city = found(g.state, 0);
    city.buildings.push("library", "altar", "market");
    bumpRevision(g.state);
    const probe = (categories?: string[]): CardEffect => ({
      kind: "pays",
      where: "empire",
      basis: "count",
      to: "faith",
      amount: 1,
      count: "buildingsOfCategories",
      categories: categories as never,
    });
    expect(
      countOf(
        g.state,
        0,
        "theHearthFire",
        probe(["science", "faith"]) as never,
      ),
    ).toBe(2);
    // A row that never said which buildings counts none of them.
    expect(countOf(g.state, 0, "theHearthFire", probe() as never)).toBe(0);
  });

  // --- the register ----------------------------------------------------------

  it("words every one of the new shapes, with no clause left silent", () => {
    const fixtures: CardEffect[] = [
      { kind: "cardYieldAmplifier", yield: "food", amount: 1 },
      {
        kind: "cardYieldAmplifier",
        yield: "faith",
        percent: 50,
        scope: { test: "capital" },
      },
      {
        kind: "buildingYieldPercent",
        pays: "faith",
        percent: 100,
        appliedLast: true,
      },
      {
        kind: "buildingYieldPercent",
        category: "gold",
        percent: 50,
        yield: "gold",
      },
      // Batch GP2's two selectors: one named row (Rūmī) and the marvels (Dürer).
      // Their own block is `greatPeopleShapes.test.ts`; they are here because
      // this is the register of what the describer has words for.
      { kind: "buildingYieldPercent", building: "altar", percent: 100 },
      { kind: "buildingYieldPercent", wonder: true, percent: 50 },
      { kind: "slotPosition", slot: "economic", position: 1, factor: 2 },
      { kind: "periodic", everyTurns: 10, pays: "gold", amount: 25 },
      {
        kind: "periodic",
        everyTurns: 15,
        pays: "culture",
        count: "buildingsOfCategories",
        categories: ["science", "faith"],
      },
      {
        kind: "periodic",
        everyTurns: 7,
        pays: "science",
        count: "empireYield",
        voice: "production",
      },
      { kind: "cityRenownPercent", percent: 50 },
      {
        kind: "pays",
        where: "route",
        food: 1,
        production: 1,
        origin: { test: "hasBuilding", building: "market" },
      },
      {
        kind: "pays",
        where: "city",
        basis: "count",
        to: "faith",
        amount: 1,
        count: "rerollsWhileSlotted",
      },
    ];
    for (const effect of fixtures) {
      const clauses = describeEffects([effect]);
      expect(clauses.length, effect.kind).toBeGreaterThan(0);
      for (const clause of clauses) {
        expect(clause.text, effect.kind).toBeTruthy();
        // Every named thing is a keyword ref, and no surface prints a raw one.
        expect(stripRefs(clause.text).includes("[["), clause.text).toBe(false);
      }
    }
  });

  it("keeps the new slot fields absent until something writes one", () => {
    // Absence is nought, so a save from before this batch and a save from after
    // it serialise identically — which is what "no schema bump" means here.
    const g = game();
    seat(g.state, 0, 0, "theHearthFire");
    expect(snapshotState(g.state)).not.toContain("nextFiresTurn");
    expect(snapshotState(g.state)).not.toContain("firePeriod");
    expect(snapshotState(g.state)).not.toContain("rerollsSeen");
  });
});

/**
 * **Batch G — cadence and chairs** (`docs/fewer-things-plan.md` row G;
 * `docs/history/fewer-things.md` §1 "The levers" and §6 item 9, ruled by the user on the
 * third pass, 2026-09-06). The last batch of the fewer-things pass and the one
 * that turns dials rather than writing rows: the deck was finished in batch F,
 * so the two numbers that say *how often a card arrives* and *how many can sit
 * down* are set against the finished deck.
 *
 * Both are pinned here, off the data, because both are rulings rather than
 * measurements — the pacing harness reports the turns a scripted empire drafts
 * on and asserts nothing about them (the user, 2026-09-06: "stop using scripted
 * bots for measuring changes"), so the ruled figures need a home that fails when
 * somebody edits the sheet.
 */
describe("the cadence and the chairs, as ruled on the third pass", () => {
  it("eases the draft ladder to 12 + 5n + n^2.2", () => {
    // 2.25 → 2.8 (`docs/history/fewer-things.md` §1's lever table, RULED third pass):
    // "20 drafts by t92 → 14; opening drafts land on the same turns (4, 7, 11);
    // late gaps open to 8–10". Then **a fifth slower** (the user, 2026-09-15,
    // `docs/flags.md` (qqqqq): "they get expensive too quickly") — the base
    // stays, the linear term 6 → 5 and the exponent 2.8 → 2.65. Then **flatter
    // again, measured** (batch B1, `docs/flags.md` (aaaaaa): "our long spans of
    // time between drafts") — the exponent 2.65 → 2.2, the pair that gave one
    // and a half times the drafts by turn 160 in a six-seat bot game with the
    // opening cadence kept (the table is `docs/orders-and-doctrines.md`, "The
    // draft pass"). The seal is RULED untouched — a card slotted in and out is
    // skill expression (2026-09-05, re-ruled here).
    expect(STATECRAFT.meter).toEqual({
      costBase: 12,
      costLinear: 5,
      costExponent: 2.2,
      sealTurns: 5,
    });
    // The shape of the ruling, stated as arithmetic rather than as a story.
    // **The opening is as good as untouched**: the first rung is the base on
    // every curve, the second is the same eighteen, and the third is two
    // culture under the 2.65 ladder's — under a turn's income, which is why the
    // first three drafts landed on the same turns in the measurement.
    const OLD = (n: number): number => Math.floor(12 + 6 * n + n ** 2.25);
    const FIFTH_SLOWER = (n: number): number => Math.floor(12 + 5 * n + n ** 2.65);
    expect([0, 1, 2].map(draftCost)).toEqual([12, 18, 26]);
    expect([0, 1, 2].map(FIFTH_SLOWER)).toEqual([12, 18, 28]);
    expect([0, 1, 2].map(OLD)).toEqual([12, 19, 28]);
    // **The late rungs are where the ease lands.** The fewer-things ladder
    // asked 879 for the twentieth draft, the third pass 3932, a fifth slower
    // 2554; B1 asks 757 — under the fewer-things ladder again, which is what
    // one and a half times the drafts costs.
    expect(draftCost(19)).toBe(757);
    expect(FIFTH_SLOWER(19)).toBe(2554);
    expect(OLD(19)).toBe(879);
  });

  it("lays every live government's chairs out of its ruled mix, and each mix fills its rung (C2)", () => {
    // **Replaced by batch C2.** This test pinned the third pass's quarter cut
    // of the old three-flavour spreads (`GovernmentDef.slots`), a field the
    // decks rework had stopped reading and C2 removed. What stands in its
    // place is the four-type mix of `docs/plans/doctrines-governments-chairs.md`
    // section 4, assigned on 2026-10-16, with the Chiefdom's mix, the Wildcard
    // rule and the tier-38 retirement ruled by the user the same day.
    /** A government's mix, M/E/C/W, as the plan's chair table prints it. */
    const mix = (id: GovernmentId): [number, number, number, number] => {
      const spread = slotSpread(id);
      return [spread.military, spread.economic, spread.civic, spread.wildcard];
    };
    // Batch DS9: the chiefdom's three chairs are all Wildcard chairs.
    expect(mix(STARTING_GOVERNMENT)).toEqual([0, 0, 0, 3]);
    expect(mix("warChief")).toEqual([2, 1, 1, 1]);
    expect(mix("councilOfElders")).toEqual([1, 2, 1, 1]);
    expect(mix("priestKing")).toEqual([1, 1, 2, 1]);
    // Batch G1 (the user's ruling of 2026-11-10): tier 10 has six chairs, and
    // the Aristocracy replaces the retired Theocracy, whose row keeps its mix.
    expect(mix("tyranny")).toEqual([3, 1, 1, 1]);
    expect(mix("republic")).toEqual([1, 3, 1, 1]);
    expect(mix("aristocracy")).toEqual([1, 1, 3, 1]);
    expect(mix("imperium")).toEqual([3, 2, 1, 2]);
    expect(mix("merchantLeague")).toEqual([1, 3, 2, 2]);
    expect(mix("divineMandate")).toEqual([2, 1, 3, 2]);
    expect(mix("theSultanate")).toEqual([4, 2, 2, 3]);
    expect(mix("theEstates")).toEqual([2, 4, 2, 3]);
    expect(mix("theCuria")).toEqual([2, 2, 4, 3]);

    // **Each mix adds up to its rung's chairs**: 3, 5, 6, 8 and 11 at tiers 0,
    // 4, 10, 18 and 26. The row's `chairs` and the ladder must agree with the
    // mix, or a council would lay out more chairs than it has types for.
    const RUNG_CHAIRS = new Map<number, number>([
      [0, 3],
      [4, 5],
      [10, 6],
      [18, 8],
      [26, 11],
    ]);
    const live = GOVERNMENT_IDS.filter((id) => governmentDef(id).retired !== true);
    expect(live).toHaveLength(13);
    for (const id of live) {
      const tier = governmentDef(id).tier;
      const total = mix(id).reduce((sum, n) => sum + n, 0);
      expect(total, id).toBe(RUNG_CHAIRS.get(tier));
      expect(total, id).toBe(slotCount(id));
      expect(total, id).toBe(chairsAtTier(tier));
      expect(slotLayout(id), id).toHaveLength(total);
      // **Every government has a Wildcard chair**, so no card the shelf deals
      // is ever without somewhere to sit.
      expect(mix(id)[3], id).toBeGreaterThanOrEqual(1);
    }

    // **One government leads each type at every rung above the first**: the
    // martial one Military, the mercantile one Economic, the sacred and
    // learned one Civic.
    for (const tier of GOVERNMENT_TIERS) {
      const leads = governmentsAtTier(tier).map((id) => {
        const [m, e, c] = mix(id);
        const top = Math.max(m, e, c);
        return [m, e, c].indexOf(top);
      });
      expect([...leads].sort(), `tier ${tier}`).toEqual([0, 1, 2]);
    }

    // **The layout groups the chairs by type**, Military first and Wildcard
    // last, so a chair a card or a leader adds extends the Wildcard run.
    expect(slotLayout("divineMandate")).toEqual([
      "military",
      "military",
      "economic",
      "civic",
      "civic",
      "civic",
      "wildcard",
      "wildcard",
    ]);
    expect(CHAIR_TYPES).toEqual(["military", "economic", "civic", "wildcard"]);
  });
});

// --- batch E4a: the deferred rows, first half -------------------------------

/**
 * The clauses the audit of 2026-09-07 ruled *build*
 * (`docs/audit/deferred-rows.md`), one case per row.
 *
 * Each is a data row on a shape that already existed or on one field's worth of
 * new vocabulary, so what is pinned here is that the row **pays what its own
 * text says** on a real bench — not that a shape exists, which the register test
 * above already answers.
 */
describe("the deferred rows of batch E4a", () => {
  it("The Curia no longer pays for each Cathedral (batch G1)", () => {
    // The tithe per Cathedral was The Curia's row until the user's ruling of
    // 2026-11-10. The new Curia raises the seated Civic cards instead, so a
    // Cathedral alone pays the government nothing.
    const g = game(4101);
    const city = found(g.state, 0);
    playerById(g.state, 0)!.statecraft.government = "theCuria";
    city.buildings.push("cathedral");
    bumpRevision(g.state);
    expect(explainCardEmpireYields(g.state, 0).some((line) => line.card === "theCuria")).toBe(false);
  });
});

/**
 * The scope minted by the site ruling of 2026-09-08 (batch T1, flags (uu): "To
 * build petra, you only need to be settled on or adjacent to desert").
 *
 * One behavioural test for the new member and one register beside it, the
 * discipline every scope pass above keeps: the kind-level registers cannot see a
 * *value inside* a shape they already count, so a scope declared and read by
 * nothing would be a switch arm nobody reaches. This one is named by a
 * building's `requiresSite` rather than by a card, which is where the register
 * has to look for it.
 */
describe("terrainBeside — the third ring in the family", () => {
  it("admits the centre and the six around it, and nothing further out", () => {
    const g = game();
    const city = found(g.state, 0);
    const scope = { test: "terrainBeside", terrain: "desert" } as const;
    const centre = getTileAt(g.state.map, city.col, city.row)!;
    centre.terrain = "grassland";
    const around = neighborTiles(g.state.map, tileHex(centre));
    for (const tile of around) tile.terrain = "grassland";
    expect(cityScopeAdmits(g.state, city, scope)).toBe(false);

    // The ring of six admits it — this is the half `onTerrain` refused.
    around[0]!.terrain = "desert";
    expect(cityScopeAdmits(g.state, city, scope)).toBe(true);
    expect(
      cityScopeAdmits(g.state, city, { test: "onTerrain", terrain: "desert" }),
    ).toBe(false);

    // And so does the centre itself, for the family's reason: a town founded in
    // the sand is not further from the desert than its neighbour is.
    around[0]!.terrain = "grassland";
    centre.terrain = "desert";
    expect(cityScopeAdmits(g.state, city, scope)).toBe(true);

    // Ground the borders may one day take in is not ground beside the town —
    // that is `terrainInBorders`, and a different question.
    centre.terrain = "grassland";
    const far = getTileAt(g.state.map, city.col + 2, city.row)!;
    expect(around.includes(far)).toBe(false);
    far.terrain = "desert";
    expect(cityScopeAdmits(g.state, city, scope)).toBe(false);
    expect(
      cityScopeAdmits(g.state, city, {
        test: "terrainInBorders",
        terrain: "desert",
      }),
    ).toBe(false);
  });

  it("is named by a live row — Petra, which the ruling widened", () => {
    const named = new Set<string>();
    const note = (scope: unknown): void => {
      if (!scope || typeof scope !== "object") return;
      const test = (scope as { test?: string }).test;
      if (test !== undefined) named.add(test);
      for (const inner of (scope as { of?: unknown[] }).of ?? []) note(inner);
    };
    for (const id of BUILDING_IDS) note(buildingDef(id).requiresSite);
    expect(named.has("terrainBeside")).toBe(true);
    // Petra's own row, so the ruling cannot be quietly moved off it.
    expect(buildingDef("petra").requiresSite).toEqual({
      test: "terrainBeside",
      terrain: "desert",
    });
  });
});

// --- the Governments marks of 2026-09-08 (batch B1b) ------------------------

/**
 * The user's marks on the Governments table of `docs/orders-and-doctrines.md`
 * (`docs/flags.md` item (zz)), which rode into an earlier commit and were missed
 * by the Orders pass above.
 *
 * Three chairs, and two of them moved for one reason: a tier-4 or tier-10
 * government was being taken for its chairs rather than for its law. What the
 * marks buy is a **reason to be a tyrant** — flat strength that pays on the turn
 * the chair is taken, where a scaled line paid nothing until the fifth city.
 */
describe("the Governments marks of 2026-09-08", () => {
  /** What a government adds to one warrior's attack, as the plan folds it. */
  function combatLines(
    seed: number,
    government: "warChief" | "tyranny",
  ): number {
    const g = createGame({
      seed,
      sizeName: "duel",
      players: [{ name: "Ada", color: "#d4502e", isHuman: true }],
      barbarians: true,
    });
    const wild = g.state.players.find((p) => p.barbarian)!;
    const mine =
      g.state.units.find((u) => u.ownerId === 0 && u.type === "warrior") ??
      createUnit(
        g.state,
        0,
        "warrior",
        g.state.units[0]!.col,
        g.state.units[0]!.row,
      );
    const target = getTileAt(g.state.map, mine.col + 1, mine.row)!;
    createUnit(g.state, wild.id, "warrior", target.col, target.row);
    const before = previewCombat(g.state, mine.id, {
      col: target.col,
      row: target.row,
    });
    // Terrain rolled impassable on this seed; nothing to diff. The claim is a
    // difference, so an unfought bench answers zero difference rather than lying.
    if (!before.ok) return 0;
    playerById(g.state, 0)!.statecraft.government = government;
    bumpRevision(g.state);
    const after = previewCombat(g.state, mine.id, {
      col: target.col,
      row: target.row,
    });
    if (!after.ok) return 0;
    return after.attackerStrength - before.attackerStrength;
  }

  it("War Chief — a flat two points, from the one city it starts with", () => {
    // The line was `scaled` — +1 per two cities, capped at three — so a chief
    // with one town fought at exactly nothing, which is the whole of why the
    // mark was made. **One** city is the bench, deliberately: it is the board
    // the old row paid nothing on.
    expect(
      governmentDef("warChief").effects.some(
        (effect) => effect.kind === "combatLine" && effect.scaled !== undefined,
      ),
    ).toBe(false);
    expect(combatLines(5, "warChief")).toBe(4);
  });

  it("War Chief — no writ since batch G1, and a flat reward a kill", () => {
    // The user's ruling of 2026-11-10: "Units gain +4 strength. Kills grant 10
    // science and 10 culture." The authority and the count of seated cards
    // are gone from the row.
    const g = game();
    found(g.state, 0);
    const before = foldMeter(explainAuthority(g.state, 0));
    const sc = playerById(g.state, 0)!.statecraft;
    sc.government = "warChief";
    bumpRevision(g.state);
    expect(foldMeter(explainAuthority(g.state, 0))).toBe(before);
    expect(
      windfallPayout(g.state, 0, "kill").grants.map((grant) => [
        grant.yield,
        grant.amount,
      ]),
    ).toEqual([
      ["science", 10],
      ["culture", 10],
    ]);
  });

  it("Tyranny — five points of writ and a cheaper army, and no strength (G1)", () => {
    const g = game();
    found(g.state, 0);
    const before = foldMeter(explainAuthority(g.state, 0));
    playerById(g.state, 0)!.statecraft.government = "tyranny";
    bumpRevision(g.state);
    expect(foldMeter(explainAuthority(g.state, 0))).toBe(before + 5);
    expect(combatLines(5, "tyranny")).toBe(0);
    expect(
      governmentDef("tyranny").effects.some(
        (effect) =>
          effect.kind === "rulePercent" && effect.rule === "unitUpkeep" && effect.percent === -30,
      ),
    ).toBe(true);
  });

  it("every government prints its own ratified words", () => {
    // The four early chairs carried no `text` until this batch, which is what
    // let the Governments table's Signature column drift: a cell with nothing
    // to be compared against. `statecraftDocSync.test.ts` pins the two sides
    // together; this pins that there is a side to pin.
    for (const id of GOVERNMENT_IDS) {
      const def = governmentDef(id);
      expect(def.text, id).toBeTruthy();
      // A ref never escapes the describer's brackets into ratified prose.
      expect(def.text, id).not.toContain("[[");
    }
  });
});

/**
 * **The deferred rows of batch E4b** — the ten the user's marginalia sent back
 * for a *shape* rather than for a data row (`docs/audit/deferred-rows.md`, the
 * orchestrator's answers). E4a built everything that fitted the vocabulary as it
 * stood; these are the ones that widened it.
 *
 * One behavioural test per row, carried to the ledger it lands in — this file's
 * own discipline, and the only kind of test that catches a shape declared and
 * never read. The two that are facts about *movement* (The King's Road's refill,
 * Admiralty's free landing) are tested here rather than in `movement.test.ts`
 * because what is on trial is the card and not the walk; the price itself is
 * `stepCost`'s and is read in the one place a step is priced.
 */
describe("the deferred rows of batch E4b", () => {

  it("the route scope counts a road that ends here, and not one that leaves", () => {
    const g = game(4206);
    const city = found(g.state, 0);
    const other = found(g.state, 1);
    other.ownerId = 0;
    const scope = { test: "routeEndsHere" } as const;
    expect(cityScopeAdmits(g.state, city, scope)).toBe(false);

    // A caravan carrying a route *to* this town — `Unit.trade` is the route, and
    // no register is consulted.
    const caravan = createUnit(g.state, 0, "trader", other.col, other.row);
    caravan.trade = {
      from: other.id,
      to: city.id,
      outbound: true,
    };
    expect(cityScopeAdmits(g.state, city, scope)).toBe(true);
    // The origin is not a destination.
    expect(cityScopeAdmits(g.state, other, scope)).toBe(false);
    // A dead road is inert: the scope reads `routeIsLive`, so it stops
    // admitting the moment the route's origin passes to another empire.
    other.ownerId = 1;
    expect(cityScopeAdmits(g.state, city, scope)).toBe(false);
    other.ownerId = 0;

    // The Bank read this scope until the age IV build of 2026-11-27. Its +20%
    // gold now needs only the Bank in its town.
    expect(buildingDef("bank").effects).toEqual([
      {
        kind: "percentYields",
        yield: "gold",
        percent: 20,
        scope: { test: "hasBuilding", building: "bank" },
      },
    ]);
  });

  it("the Stable wants a pasture or a camp, pays both, and hurries the horses", () => {
    const g = game(4207);
    const city = found(g.state, 0);
    const site = buildingDef("stable").requiresSite!;
    expect(site.test).toBe("any");
    // Neither work inside the borders: the site refuses, and the refusal names
    // the ground rather than a flag.
    expect(cityScopeAdmits(g.state, city, site)).toBe(false);
    // The refusal names the **ground** and not a flag — once the node that opens
    // the row is held, which is the clause `buildError` asks first.
    const owner = playerById(g.state, 0)!;
    for (const tech of ["bronzeWorking", "stonecraft", "theWheel"] as const) {
      if (!owner.techsResearched.includes(tech))
        owner.techsResearched.push(tech);
    }
    bumpRevision(g.state);
    expect(buildError(g.state, 0, "building", "stable", city)).toContain(
      "pasture",
    );

    // Either one admits it — the whole reason the composite exists.
    const near = getTileAt(g.state.map, city.col + 1, city.row)!;
    near.improvement = "camp";
    bumpRevision(g.state);
    expect(cityScopeAdmits(g.state, city, site)).toBe(true);
    near.improvement = "pasture";
    bumpRevision(g.state);
    expect(cityScopeAdmits(g.state, city, site)).toBe(true);

    // The hexes it pays, through the tile chain a building's `tileYields` land
    // in — the what-if reading, so the build list can price it too.
    const withStable = foldTileLines(
      explainTileYield(near, cityContext(g.state, city, ["stable"])),
    ).production;
    const without = foldTileLines(
      explainTileYield(near, cityContext(g.state, city)),
    ).production;
    expect(withStable).toBe(without + 1);

    // And the horses: the row's own `productionBonus` narrowed by a `class`
    // (E4a's field), read where a queue is priced — so a spearman is no quicker.
    city.buildings.push("stable");
    bumpRevision(g.state);
    const share = (id: string): number =>
      productionModifiers(g.state, city, { kind: "unit", id } as never)
        .filter((line) => line.building === "stable")
        .reduce((sum, line) => sum + line.percent, 0);
    expect(share("chariot")).toBe(25);
    expect(share("warrior")).toBe(0);
  });

  it("the Bourse turns the realm's coin into culture from the empire's own books", () => {
    const g = game(4208);
    const city = found(g.state, 0);
    const def = buildingDef("bourse");
    // A `oncePerEmpire` row, which is what lets its `rateConversion` be read
    // from the empire's walk rather than once per town.
    expect(def.oncePerEmpire).toBe(true);
    city.buildings.push("bourse");
    bumpRevision(g.state);
    const culture = (rate: number): number =>
      explainCardEmpireYields(g.state, 0, { goldPerTurn: rate })
        .filter((line) => line.card === "bourse")
        .reduce((sum, line) => sum + line.culture, 0);
    expect(culture(20)).toBe(5);
    // No coin, no song — a conversion of nothing pays no line at all.
    expect(culture(0)).toBe(0);
  });

  it("the Printing House pays the roads that leave its presses", () => {
    // The age IV build of 2026-11-27 turned the clause round: +3 gold and +3
    // culture on each route that leaves its town (`origin`), where it paid +2
    // science and +2 culture on each route that ended there.
    const g = game(4209);
    const from = found(g.state, 0);
    const to = found(g.state, 1);
    to.ownerId = 0;
    const plain = foldRouteYield(explainRouteYieldBetween(g.state, from, to));
    // At the **destination** it pays nothing: the clause asks about the town
    // the caravan left.
    to.buildings.push("printingHouse");
    bumpRevision(g.state);
    expect(foldRouteYield(explainRouteYieldBetween(g.state, from, to))).toEqual(plain);
    to.buildings.length = 0;
    from.buildings.push("printingHouse");
    bumpRevision(g.state);
    const paid = foldRouteYield(explainRouteYieldBetween(g.state, from, to));
    expect(paid.gold).toBe(plain.gold + 3);
    expect(paid.culture).toBe(plain.culture + 3);
    expect(paid.science).toBe(plain.science);
  });
});

// --- D2a: the five predicates ------------------------------------------------

/**
 * **The five predicates of D2a** (`docs/plans/decks-shape-audit.md`, "The build
 * order"): a threshold on a shelf of buildings, a worked improvement, a worked
 * great person's work, a marvel standing in the town, the negations those
 * wanted, and the ring of six on a hex condition.
 *
 * One behavioural pin per member — the true case, the false case, and the
 * sentence the describer prints — because the kind-level registers cannot see a
 * `CityScope`, an `EmpireCondition` or a `TileCondition`: a member nobody reads
 * would sail straight through them. The **member register** is the last test in
 * the block and is a read of the live table, so a predicate built and
 * un-deferred with nothing fails here rather than three files away.
 */
describe("D2a — the predicates", () => {
  useEngineEffectFixtures(["theMarketWrit"]);
  it("counts a shelf of buildings and admits the town at the threshold", () => {
    const g = game(7301);
    const city = found(g.state, 0);
    const two: CityScope = { test: "buildingsOfCategory", category: "culture", atLeast: 2 };
    city.buildings.length = 0;
    bumpRevision(g.state);
    expect(cityScopeAdmits(g.state, city, two)).toBe(false);
    city.buildings.push("monument" as never);
    expect(cityScopeAdmits(g.state, city, two)).toBe(false);
    city.buildings.push("festivalCourt" as never);
    expect(cityScopeAdmits(g.state, city, two)).toBe(true);
    // **The shelf, not the roster**: a library is a science house and buys
    // nothing here, which is the whole of what `BuildingDef.category` says.
    const three: CityScope = { ...two, atLeast: 3 };
    city.buildings.push("library" as never);
    expect(cityScopeAdmits(g.state, city, three)).toBe(false);
    city.buildings.push("garden" as never);
    expect(cityScopeAdmits(g.state, city, three)).toBe(true);
    // One walk, two readers: the count the yields ask agrees with the threshold.
    expect(
      countOf(
        g.state,
        0,
        "" as never,
        {
          kind: "pays",
          where: "city",
          basis: "count",
          count: "buildingsOfCategory",
          category: "culture",
          within: "city",
        },
        city,
      ),
    ).toBe(3);
    expect(stripRefs(cityScopeWords(two))).toBe("every city with 2 or more culture buildings");
  });

  it("asks what a citizen is standing on, not what the borders hold", () => {
    const g = game(7303);
    const city = found(g.state, 0);
    const working: CityScope = { test: "workingImprovement", improvements: ["quarry"] };
    const inBorders: CityScope = { test: "hasImprovement", improvement: "quarry" };
    const owned = ownedTiles(g.state, city).find(
      (tile) => !(tile.col === city.col && tile.row === city.row),
    )!;
    owned.improvement = "quarry" as never;
    city.workedTiles = city.workedTiles.filter(
      (cell) => !(cell.col === owned.col && cell.row === owned.row),
    );
    bumpRevision(g.state);
    // **A quarry the borders hold that nobody works**: the old scope admits it,
    // the new one does not, and that difference is the whole reason for the pair.
    expect(cityScopeAdmits(g.state, city, inBorders)).toBe(true);
    expect(cityScopeAdmits(g.state, city, working)).toBe(false);
    city.workedTiles.push({ col: owned.col, row: owned.row });
    bumpRevision(g.state);
    expect(cityScopeAdmits(g.state, city, working)).toBe(true);
    // The threshold counts the worked hexes and nothing else.
    expect(cityScopeAdmits(g.state, city, { ...working, atLeast: 2 })).toBe(false);
    expect(stripRefs(cityScopeWords(working))).toBe("every city working a Quarry");
  });

  it("asks whether a citizen works a great person's work, off the table's own marker", () => {
    const g = game(7305);
    const city = found(g.state, 0);
    const scope: CityScope = { test: "workingGreatWork" };
    const owned = ownedTiles(g.state, city).find(
      (tile) => !(tile.col === city.col && tile.row === city.row),
    )!;
    city.workedTiles = city.workedTiles.filter(
      (cell) => !(cell.col === owned.col && cell.row === owned.row),
    );
    bumpRevision(g.state);
    expect(cityScopeAdmits(g.state, city, scope)).toBe(false);
    // A farm is not a master's work; an academy is — and nothing here names one
    // of the five, because the marker on the improvement row is the reading.
    owned.improvement = "farm" as never;
    city.workedTiles.push({ col: owned.col, row: owned.row });
    bumpRevision(g.state);
    expect(cityScopeAdmits(g.state, city, scope)).toBe(false);
    owned.improvement = "academy" as never;
    bumpRevision(g.state);
    expect(cityScopeAdmits(g.state, city, scope)).toBe(true);
    expect(stripRefs(cityScopeWords(scope))).toBe("every city working a great person's work");
  });

  // Its mirror, `notHasWonder`, went in batch DS7 with its last two rows.
  it("admits a town for the marvel standing in it", () => {
    const g = game(7307);
    const city = found(g.state, 0);
    const holds: CityScope = { test: "hasWonder" };
    city.buildings.length = 0;
    bumpRevision(g.state);
    expect(cityScopeAdmits(g.state, city, holds)).toBe(false);
    // An ordinary building is not a marvel; the class is the data's own.
    city.buildings.push("monument" as never);
    expect(cityScopeAdmits(g.state, city, holds)).toBe(false);
    city.buildings.push("pyramids" as never);
    expect(cityScopeAdmits(g.state, city, holds)).toBe(true);
    expect(stripRefs(cityScopeWords(holds))).toBe("every city containing a wonder");
  });

  it("names the towns keeping no rite as a member rather than as a negation", () => {
    const g = game(7309);
    keepTheRites(g.state);
    const city = found(g.state, 0);
    expect(cityScopeAdmits(g.state, city, { test: "keepingRite" })).toBe(false);
    expect(cityScopeAdmits(g.state, city, { test: "notKeepingRite" })).toBe(true);
    expect(stripRefs(cityScopeWords({ test: "notKeepingRite" }))).toBe(
      "every city while it is keeping no rite",
    );
  });

  it("opens a clause on the peace, and shuts it the turn a war is signed", () => {
    // The bench opens at war (`statecraftHelpers`), so the gate is shut to begin
    // with and the peace is what opens it — the honest direction for a card
    // whose whole subject is that nobody is shooting at you.
    const g = game(7310);
    const city = found(g.state, 0);
    city.buildings.push("barracks" as never);
    slot(g.state, 0, "theMarketWrit" as never);
    bumpRevision(g.state);
    const culture = (): number =>
      explainCardPercentYields(g.state, city)
        .filter((line) => line.card === "theMarketWrit")
        .reduce((sum, line) => sum + line.percent, 0);
    expect(g.state.wars.some((war) => war.a === 0 || war.b === 0)).toBe(true);
    expect(culture()).toBe(0);
    closeWar(g.state, 0, 1);
    bumpRevision(g.state);
    expect(culture()).toBe(25);
    openWar(g.state, 0, 1);
    bumpRevision(g.state);
    expect(culture()).toBe(0);
    expect(
      describeEffects([
        {
          kind: "conditionRule",
          when: { test: "atPeace" },
          then: [{ kind: "happiness", amount: 1 }],
        },
      ]).map((clause) => stripRefs(clause.text)),
    ).toEqual(["while you are at peace: +1 happiness"]);
  });

  it("asks the ring of six, and answers no to a caller with no ring to hand in", () => {
    const g = game(7311);
    const city = found(g.state, 0);
    const beside: TileCondition = {
      test: "all",
      of: [
        { test: "improvement", improvement: "farm" },
        { test: "beside", of: { test: "road" } },
      ],
    };
    const centre = getTileAt(g.state.map, city.col, city.row)!;
    const field = neighborTiles(g.state.map, tileHex(centre)).find((tile) => isPassable(tile))!;
    field.improvement = "farm" as never;
    const ring = (): readonly Tile[] => neighborTiles(g.state.map, tileHex(field));
    for (const near of ring()) delete near.road;
    // No road anywhere: the farm is a farm and nothing stands beside it.
    expect(tileConditionHolds(field, beside, undefined, ring)).toBe(false);
    ring()[0]!.road = 0;
    expect(tileConditionHolds(field, beside, undefined, ring)).toBe(true);
    // **A caller with no ring answers no**, which is the member's whole bargain:
    // a granary's water line and a luxury's signature ask this predicate about a
    // bare hex, with no board behind them.
    expect(tileConditionHolds(field, beside)).toBe(false);
    // And the reach is exactly one hex — a `beside` inside a `beside` is not a
    // flood fill, because the ring does not travel into the inner question.
    expect(
      tileConditionHolds(
        field,
        { test: "beside", of: { test: "beside", of: { test: "road" } } },
        undefined,
        ring,
      ),
    ).toBe(false);
    expect(stripRefs(tileConditionWords(beside))).toBe("hex with a Farm beside a road");
    expect(stripRefs(tileConditionWords({ test: "beside", of: { test: "greatWork" } }))).toBe(
      "hex beside a great person's work",
    );
  });

  it("pays Market Gardens' coin on a hex with a road, and not on the farm beside one (batch DS3)", () => {
    const g = game(7313);
    const city = found(g.state, 0);
    slot(g.state, 0, "marketGardens" as never);
    const centre = getTileAt(g.state.map, city.col, city.row)!;
    const field = neighborTiles(g.state.map, tileHex(centre)).find((tile) => isPassable(tile))!;
    field.improvement = "farm" as never;
    delete field.road;
    for (const near of neighborTiles(g.state.map, tileHex(field))) delete near.road;
    bumpRevision(g.state);
    const coin = (): number =>
      explainTileYield(field, yieldContextFor(g.state, 0))
        .filter((line) => line.card === "marketGardens")
        .reduce((sum, line) => sum + line.gold, 0);
    expect(coin()).toBe(0);
    // A road on one of the six pays nothing now: the card asks the hex itself.
    neighborTiles(g.state.map, tileHex(field))[0]!.road = 0;
    bumpRevision(g.state);
    expect(coin()).toBe(0);
    // A road on the hex, and the hex's own breakdown grows a line for it (rule 5).
    field.road = 0;
    bumpRevision(g.state);
    expect(coin()).toBe(1);
  });

  /**
   * **The member register**, the discipline every scope pass above keeps: a
   * predicate declared, worded and evaluated but named by no live row is a
   * predicate nobody has tested. Read off the live table itself.
   */
  it("reads every predicate this batch declared from at least one live row", () => {
    const scopes = new Set<string>();
    const conditions = new Set<string>();
    const tiles = new Set<string>();
    const noteScope = (scope: unknown): void => {
      if (!scope || typeof scope !== "object") return;
      const test = (scope as { test?: string }).test;
      if (test !== undefined) scopes.add(test);
      for (const inner of (scope as { of?: unknown[] }).of ?? []) noteScope(inner);
    };
    const noteTile = (on: unknown): void => {
      if (!on || typeof on !== "object") return;
      const test = (on as { test?: string }).test;
      if (test !== undefined) tiles.add(test);
      const nested = (on as { of?: unknown }).of;
      if (Array.isArray(nested)) for (const inner of nested) noteTile(inner);
      else if (nested !== undefined) noteTile(nested);
    };
    const walk = (effects: readonly CardEffect[]): void => {
      for (const effect of effects) {
        noteScope((effect as { scope?: unknown }).scope);
        noteTile((effect as { on?: unknown }).on);
        if (effect.kind === "conditionRule") {
          conditions.add(effect.when.test);
          walk(effect.then);
        }
      }
    };
    for (const id of [...GOVERNMENT_IDS, ...DOCTRINE_IDS, ...ORDER_IDS])
      walk(cardDef(id).effects);
    for (const test of [
      "buildingsOfCategory",
      "workingImprovement",
      "workingGreatWork",
      "hasWonder",
    ]) {
      expect(scopes.has(test), test).toBe(true);
    }
    // `notKeepingRite` has had no row since batch R1, which removed The Rites
    // Commonwealth's penalty (the user, 2026-10-25: "remove malice"). The
    // predicate stays, because the Devotion themes pass lists it among the
    // scopes its cards may use. The test "names the towns keeping no rite as a
    // member rather than as a negation" above still evaluates it and prints
    // its words. If a Devotion row comes to use it, it joins the list again;
    // if none does, the predicate goes.
    expect(conditions.has("atPeace")).toBe(true);
    for (const test of ["beside", "road"]) expect(tiles.has(test), test).toBe(true);
  });
});

// --- D2b: the counts and the reach -------------------------------------------

/**
 * **The seven shapes of D2b** (`docs/plans/decks-shape-audit.md`, "The build
 * order"): counts and ceilings on the five effects that carried none, a scope
 * on the renown trickle and on the purchase rider, the empire-building
 * selector, a per-town writ price, and four distinct-kind counts.
 *
 * D2a's discipline, one grade over: every one of these is a **field** on a shape
 * that already stands, so the kind-level register cannot see any of them — a
 * field declared, worded and read by nothing would sail straight through it. So
 * one behavioural pin apiece (a true case, a false case, the ceiling where there
 * is one, and the describer's sentence), and a member register at the foot of
 * the block that reads the live table itself.
 */
describe("D2b — counts and reach", () => {
  useEngineEffectFixtures(["commercialEducation","financedIndustry","theHomeMarket","theMoneyLenders","exportGuilds","theExchange","theScholarsRoads","theCustomsHouses","theEndowment","commerceSaltTithes","merchantPrinces"]);
  it("counts hammers behind a thing, and stops at the card's own ceiling", () => {
    const g = game(7401);
    const city = found(g.state, 0);
    slot(g.state, 0, "commercialEducation" as never);
    const share = (): number =>
      cardProduction(g.state, city, "building", undefined, "theMagnumOpus" as never).reduce(
        (sum, line) => sum + line.percent,
        0,
      );
    // Nothing taken, nothing paid: a count of nought buys no helping at all, and
    // the line is absent from the list rather than sitting in it at zero.
    expect(share()).toBe(0);
    // Three seized towns, three helpings of ten (the Dominion sheet raised the
    // helping from five to ten and the ceiling stayed at forty).
    for (let seized = 0; seized < 3; seized++) found(g.state, 0).captured = true;
    bumpRevision(g.state);
    expect(share()).toBe(30);
    // And the ceiling is in helpings, printed as the figure the card prints: ten
    // captured towns are four helpings, which is the forty percent it says.
    for (let seized = 0; seized < 7; seized++) found(g.state, 0).captured = true;
    bumpRevision(g.state);
    expect(share()).toBe(40);
    // The bonus names the Opus and nothing else — a counted share is still a
    // narrowing on the row being built.
    expect(cardProduction(g.state, city, "building", undefined, "monument" as never)).toEqual([]);
    expect(stripRefs(describeCard("commercialEducation" as never)[0]!.text)).toBe(
      "+10% production toward The Magnum Opus per captured city you hold (at most +40%)",
    );
  });

  it("opens a road per helping of a count, and caps it", () => {
    const g = game(7403);
    const city = found(g.state, 0);
    slot(g.state, 0, "financedIndustry" as never);
    const fromCards = (): number =>
      explainRouteSlots(g.state, 0)
        .filter((line) => line.source.includes(orderDef("financedIndustry").name))
        .reduce((sum, line) => sum + line.slots, 0);
    expect(fromCards()).toBe(0);
    // One shipyard is half a road and buys nothing: the divisor floors, exactly
    // as every other count's does.
    city.buildings.push("shipyard" as never);
    bumpRevision(g.state);
    expect(fromCards()).toBe(0);
    found(g.state, 0).buildings.push("shipyard" as never);
    bumpRevision(g.state);
    expect(fromCards()).toBe(1);
    // Six shipyards are three helpings, and the card's ceiling is two.
    for (let more = 0; more < 4; more++) found(g.state, 0).buildings.push("shipyard" as never);
    bumpRevision(g.state);
    expect(fromCards()).toBe(2);
    expect(stripRefs(describeCard("financedIndustry" as never)[0]!.text)).toBe(
      "+1 trade route per 2 Shipyards (at most +2)",
    );
  });

  it("pays a share of a town's own fold with no cap", () => {
    const g = game(7405);
    const city = found(g.state, 0);
    slot(g.state, 0, "theLearnedPatron" as never);
    city.buildings.push("monument" as never, "festivalCourt" as never);
    bumpRevision(g.state);
    const beakers = (culture: number): number =>
      cardYieldConversions(g.state, city, {
        food: 0,
        production: 0,
        gold: 0,
        science: 0,
        culture,
        faith: 0,
      })
        .filter((line) => line.card === "theLearnedPatron")
        .reduce((sum, line) => sum + line.science, 0);
    expect(beakers(40)).toBe(12);
    // Batch DS7 removed The Learned Patron's cap of 18 a town, so the share
    // grows with the culture: 120 culture pays 18 and 400 pays 60.
    expect(beakers(120)).toBe(36);
    expect(beakers(400)).toBe(120);
    // And the scope is still what admits the town at all.
    city.buildings.length = 0;
    bumpRevision(g.state);
    expect(beakers(400)).toBe(0);
  });

  it("caps a per-town writ at the capacity the card prints, not at the towns", () => {
    const g = game(7409);
    slot(g.state, 0, "theHomeMarket" as never);
    const writ = (): number =>
      cardAuthority(g.state, 0)
        .filter((line) => line.card === "theHomeMarket")
        .reduce((sum, line) => sum + line.amount, 0);
    expect(writ()).toBe(0);
    const raise = (): void => {
      const town = found(g.state, 0);
      town.buildings.push("monument" as never, "festivalCourt" as never, "garden" as never);
    };
    raise();
    bumpRevision(g.state);
    expect(writ()).toBe(2);
    for (let more = 0; more < 5; more++) raise();
    bumpRevision(g.state);
    // Six towns at two apiece is twelve — the ceiling, reached exactly.
    expect(writ()).toBe(12);
    raise();
    bumpRevision(g.state);
    expect(writ()).toBe(12);
    expect(stripRefs(describeCard("theHomeMarket" as never)[0]!.text)).toBe(
      "+2 authority capacity per city with 3 or more culture buildings (at most +12)",
    );
  });

  it("narrows a standing trickle of renown to the towns that earned it", () => {
    const g = game(7411);
    const capital = found(g.state, 0);
    slot(g.state, 0, "theMoneyLenders" as never);
    const trickle = (): number =>
      cardRenownLines(g.state, 0)
        .filter((line) => line.card === "theMoneyLenders")
        .reduce((sum, line) => sum + line.amount, 0);
    // The capital is refused by the row's own scope, and a bare town by its
    // shelf: the trickle is nought where a *flat* per-city line would have paid.
    expect(trickle()).toBe(0);
    const province = found(g.state, 0);
    province.buildings.push("monument" as never, "festivalCourt" as never);
    bumpRevision(g.state);
    expect(trickle()).toBe(2);
    // The capital keeps its shelves and still pays nothing — which is the whole
    // sentence a scope-less trickle could not say.
    capital.buildings.push("monument" as never, "festivalCourt" as never);
    bumpRevision(g.state);
    expect(trickle()).toBe(2);
    expect(stripRefs(describeCard("theMoneyLenders" as never)[0]!.text)).toBe(
      "+2 renown per turn and +5 food in every city but your capital with 2 or more culture buildings",
    );
  });

  it("names the class of building an empire allows one of, three ways", () => {
    const g = game(7413);
    const city = found(g.state, 0);
    const scope: CityScope = { test: "hasEmpireBuilding" };
    expect(cityScopeAdmits(g.state, city, scope)).toBe(false);
    // A **marvel is not one of these** — the two classes are separate by the
    // marker's own reading, and a card that meant both would say both.
    city.buildings.push("pyramids" as never);
    bumpRevision(g.state);
    expect(cityScopeAdmits(g.state, city, scope)).toBe(false);
    city.buildings.push("forum" as never);
    bumpRevision(g.state);
    expect(cityScopeAdmits(g.state, city, scope)).toBe(true);
    // The count pays per house, where the predicate admits the town once.
    const houses = (): number =>
      countOf(g.state, 0, "" as never, {
        kind: "pays",
        where: "empire",
        basis: "count",
        count: "empireBuildings",
        to: "authority",
        amount: 0,
      });
    expect(houses()).toBe(1);
    const second = found(g.state, 0);
    second.buildings.push("bourse" as never);
    bumpRevision(g.state);
    expect(houses()).toBe(2);
    expect(cityScopeAdmits(g.state, second, scope)).toBe(true);
    // And the third reading: hammers behind one of them, and behind nothing
    // else. A judgement of this batch's — an empire building is a *building* to
    // every reader of `ProductionCategory`, so the narrowing sits beside the two
    // narrowings already on the bonus rather than becoming a fifth category.
    slot(g.state, 0, "exportGuilds" as never);
    // **Held and put back**, the pattern the Orchard Tithe pin two tests down
    // keeps. D2b borrowed this row while it was still deferred and blanked it
    // afterwards, which was harmless then and is not now: D2c un-deferred it,
    // and a stub left in place would have left the live card hollow for every
    // later test in this file — including the member register at the foot of it,
    // which reads the table to find out what is named.
    const commissions = orderDef("exportGuilds" as never).effects;
    (orderDef("exportGuilds" as never) as { effects: CardEffect[] }).effects = [
      { kind: "productionBonus", category: "building", empireBuilding: true, percent: 25 },
    ];
    bumpRevision(g.state);
    const speed = (building: string): number =>
      cardProduction(g.state, city, "building", undefined, building as never).reduce(
        (sum, line) => sum + line.percent,
        0,
      );
    expect(speed("forum")).toBe(25);
    expect(speed("monument")).toBe(0);
    expect(speed("pyramids")).toBe(0);
    (orderDef("exportGuilds" as never) as { effects: CardEffect[] }).effects =
      commissions as CardEffect[];
  });

  it("reprices one town's writ, and the floor holds at both ends", () => {
    const g = game(7415);
    const capital = found(g.state, 0);
    const town = found(g.state, 0);
    town.buildings.push("forum" as never);
    bumpRevision(g.state);
    // Negated back to a magnitude, and `+ 0` so a free town reads as nought
    // rather than as negative nought — a ledger figure is compared byte for byte.
    const priceOf = (city: City): number =>
      -explainAuthority(g.state, 0)
        .filter((line) => line.part === "cost" && line.source.startsWith(city.name))
        .reduce((sum, line) => sum + line.value, 0) + 0;
    const before = priceOf(town);
    expect(before).toBeGreaterThan(1);
    expect(cardCityCostRows(g.state, town).delta).toBe(0);
    slot(g.state, 0, "theExchange" as never);
    expect(cardCityCostRows(g.state, town).delta).toBe(-1);
    expect(priceOf(town)).toBe(before - 1);
    // **A town the scope refuses is untouched**, which is the whole point of the
    // rule carrying a scope rather than being a constant of the realm.
    expect(cardCityCostRows(g.state, capital).delta).toBe(0);
    // **And the floor is two-sided.** The capital costs nothing; a discount on
    // it must not become a charge, which a naïve floor at one would have made it.
    expect(priceOf(capital)).toBe(0);
    capital.buildings.push("bourse" as never);
    bumpRevision(g.state);
    expect(cardCityCostRows(g.state, capital).delta).toBe(-1);
    expect(priceOf(capital)).toBe(0);
    // A town already at one stays at one rather than going free: two deltas sum,
    // exactly as two deltas on any other constant here do.
    slot(g.state, 0, "theScholarsRoads" as never);
    town.buildings.push("monument" as never, "festivalCourt" as never, "garden" as never);
    bumpRevision(g.state);
    expect(cardCityCostRows(g.state, town).delta).toBe(-2);
    expect(priceOf(town)).toBe(Math.max(1, before - 2));
    expect(stripRefs(describeCard("theExchange" as never)[0]!.text)).toBe(
      "the authority a city holding an empire building costs falls by 1",
    );
  });

  it("counts kinds rather than things, on four different shelves", () => {
    const g = game(7417);
    const city = found(g.state, 0);
    const ask = (count: string): number =>
      countOf(
        g.state,
        0,
        "" as never,
        {
          kind: "pays",
          where: "empire",
          basis: "count",
          count: count as never,
          to: "authority",
          amount: 0,
        },
        city,
      );
    // The shelves a town holds: two culture houses are one kind, and a library
    // is a second.
    city.buildings.length = 0;
    bumpRevision(g.state);
    expect(ask("distinctBuildingCategories")).toBe(0);
    city.buildings.push("monument" as never, "festivalCourt" as never);
    bumpRevision(g.state);
    expect(ask("distinctBuildingCategories")).toBe(1);
    city.buildings.push("library" as never);
    bumpRevision(g.state);
    expect(ask("distinctBuildingCategories")).toBe(2);

    // The kinds of wild ground and of master's work a town's citizens stand on.
    const worked = ownedTiles(g.state, city).filter(
      (tile) => !(tile.col === city.col && tile.row === city.row),
    );
    city.workedTiles = worked.slice(0, 4).map((tile) => ({ col: tile.col, row: tile.row }));
    for (const tile of worked.slice(0, 4)) {
      tile.feature = "none";
      delete tile.improvement;
    }
    bumpRevision(g.state);
    expect(ask("distinctWorkedFeatures")).toBe(0);
    expect(ask("distinctWorkedGreatWorks")).toBe(0);
    worked[0]!.feature = "forest" as never;
    worked[1]!.feature = "forest" as never;
    bumpRevision(g.state);
    // Two woods are one kind of wild ground — the whole difference between this
    // count and `workedTilesInCity`.
    expect(ask("distinctWorkedFeatures")).toBe(1);
    worked[2]!.feature = "jungle" as never;
    bumpRevision(g.state);
    expect(ask("distinctWorkedFeatures")).toBe(2);
    worked[0]!.improvement = "academy" as never;
    worked[1]!.improvement = "academy" as never;
    bumpRevision(g.state);
    expect(ask("distinctWorkedGreatWorks")).toBe(1);
    worked[2]!.improvement = "manufactory" as never;
    worked[3]!.improvement = "farm" as never;
    bumpRevision(g.state);
    // A farm is not a master's ground, however many citizens stand on it.
    expect(ask("distinctWorkedGreatWorks")).toBe(2);

    // And the families whose legacies the realm still keeps — **held**, not
    // earned: a revoked mark leaves the count the turn it is written.
    const player = playerById(g.state, 0)!;
    expect(ask("legacyFamilies")).toBe(0);
    const first = GREAT_PERSON_IDS[0]!;
    const other = GREAT_PERSON_IDS.find(
      (id) => greatPersonDef(id).family !== greatPersonDef(first).family,
    )!;
    player.legacies.push({ id: first, age: 1 });
    bumpRevision(g.state);
    expect(ask("legacyFamilies")).toBe(1);
    player.legacies.push({ id: other, age: 1 });
    bumpRevision(g.state);
    expect(ask("legacyFamilies")).toBe(2);
    for (const held of player.legacies) held.revoked = true;
    bumpRevision(g.state);
    expect(ask("legacyFamilies")).toBe(0);
  });

  it("asks a price where the counter stands, and of which shelf", () => {
    const g = game(7419);
    const bare = found(g.state, 0);
    const barracks = found(g.state, 0);
    barracks.buildings.push("barracks" as never);
    slot(g.state, 0, "theCustomsHouses" as never);
    bumpRevision(g.state);
    const priced = (city: City): number =>
      explainPurchaseCost(g.state, 0, city.id, { kind: "unit", id: "warrior" as never }, "gold")!
        .total;
    // The discount is the barracks town's and nobody else's.
    expect(priced(barracks)).toBeLessThan(priced(bare));
    // And the shelf: Fixture 44' twenty percent is off a culture building
    // and off nothing else, in a town that holds a wonder. (This pin read The
    // Tithe until batch S turned that card's discount into gold, ruling
    // (qqqqqq) 1.)
    const marvel = found(g.state, 0);
    marvel.buildings.push("pyramids" as never);
    slot(g.state, 0, "theEndowment" as never);
    bumpRevision(g.state);
    const building = (city: City, id: string): number =>
      explainPurchaseCost(g.state, 0, city.id, { kind: "building", id: id as never }, "gold")!
        .total;
    expect(building(marvel, "festivalCourt")).toBeLessThan(building(bare, "festivalCourt"));
    expect(building(marvel, "library")).toBe(building(bare, "library"));
  });

  it("pays a hex a helping for every neighbour that answers, up to the cap", () => {
    const g = game(7421);
    const city = found(g.state, 0);
    slot(g.state, 0, "commerceSaltTithes" as never);
    // A row built for the pin, because the four cards the audit counted for the
    // ring are each held by a second clause the vocabulary still cannot say —
    // see the notes on those rows.
    const held = orderDef("commerceSaltTithes" as never).effects;
    (orderDef("commerceSaltTithes" as never) as { effects: CardEffect[] }).effects = [
      {
        kind: "pays",
        where: "hex",
        on: { test: "improvement", improvement: "farm" },
        perNeighbour: { test: "road" },
        max: 2,
        gold: 1,
      },
    ];
    const centre = getTileAt(g.state.map, city.col, city.row)!;
    const field = neighborTiles(g.state.map, tileHex(centre)).find((tile) => isPassable(tile))!;
    field.improvement = "farm" as never;
    const ring = neighborTiles(g.state.map, tileHex(field));
    for (const near of ring) delete near.road;
    bumpRevision(g.state);
    const coin = (): number =>
      explainTileYield(field, yieldContextFor(g.state, 0))
        .filter((line) => line.card === "commerceSaltTithes")
        .reduce((sum, line) => sum + line.gold, 0);
    // No road beside it, no helping — and the line is absent rather than zero.
    expect(coin()).toBe(0);
    ring[0]!.road = 0;
    bumpRevision(g.state);
    expect(coin()).toBe(1);
    ring[1]!.road = 0;
    bumpRevision(g.state);
    expect(coin()).toBe(2);
    // Three roads, and the ceiling holds — the helping is capped, not the bag.
    ring[2]!.road = 0;
    bumpRevision(g.state);
    expect(coin()).toBe(2);
    // **One labelled entry, whatever the ring says**: rule 5 holds, so the
    // breakdown is still a list a player can add up.
    expect(
      explainTileYield(field, yieldContextFor(g.state, 0)).filter(
        (line) => line.card === "commerceSaltTithes",
      ),
    ).toHaveLength(1);
    // And a caller with no ring pays nothing — `beside`'s own bargain.
    expect(
      explainTileYield(field)
        .filter((line) => line.card === "commerceSaltTithes")
        .reduce((sum, line) => sum + line.gold, 0),
    ).toBe(0);
    (orderDef("commerceSaltTithes" as never) as { effects: CardEffect[] }).effects = held;
  });
});

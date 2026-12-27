import { useFixtures } from '../expansionistCuraFixtures';
useFixtures();
/**
 * **Rule input 1** (batch E12 of `docs/plans/expansionist-themes-triage.md`,
 * reading 33). `expansionist.test.ts` checks the row against the sheet. This
 * file checks the shape the batch added:
 *
 *   · the `holdsBuilding` city rule: a town its scope admits holds its
 *     building. Rule input 1's scope is `connected`, so a
 *     connected town holds an Aqueduct, and so does the capital, which
 *     is a connected town since the ruling of 2026-12-19;
 *   · `townBuildings` and `townHoldsBuilding`, the one reading of what a town
 *     holds. The town gains what an Aqueduct does (its water, its growth) and
 *     counts as having one for every card that asks (The Waterworks, The Great
 *     Aqueducts, Hydraulic Schools, The Public Good);
 *   · what was built does not move: the town's own list, upkeep, the build
 *     list, buying, and the completion moment (The Coming of the Water);
 *   · the register: every reader of `City.buildings` in `src/sim`, and every
 *     reader moved to the one reading, each with its reason;
 *   · the words of the card.
 */

import { describe, expect, it } from 'vitest';

import { cityIsWatered } from '../../../src/sim/buildingEffects';
import { explainGrowthPercent, foundCityAt, refreshCityDerived } from '../../../src/sim/cities';
import { explainHappiness } from '../../../src/sim/meters';
import { readCity } from '../../../src/sim/readings';
import { purchaseError } from '../../../src/sim/purchase';
import { writeEstablishedPost } from '../../../src/sim/posts';
import { type City, type GameState, addBuilding, bumpRevision, playerById } from '../../../src/sim/state';
import {
  cityScopeAdmits,
  countOf,
  describeCard,
  liveCityEffects,
  stripRefs,
} from '../../../src/sim/statecraft';
import {
  cardHeldBuildings,
  townBuildings,
  townHoldsBuilding,
  townShelf,
} from '../../../src/sim/statecraft/evaluator';
import { type CardPaysEffect, type OrderId, orderDef } from '../../../src/sim/statecraftData';
import { buildError } from '../../../src/sim/tech';
import { explainBuildingUpkeep } from '../../../src/sim/upkeep';
import { at, bareState } from '../improvementHelpers';

/** Puts a card in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

/** Takes every card out of this seat's chairs. */
function unslotAll(state: GameState, playerId: number): void {
  playerById(state, playerId)!.statecraft.slots = [];
  bumpRevision(state);
}

/** One town of the given size on the bare board, with an empty queue. */
function town(state: GameState, col: number, row: number, population: number, owner = 0): City {
  const city = foundCityAt(state, owner, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/**
 * Three towns in a row on dry grassland: the capital, a connected town,
 * and a town with no trading post.
 */
function board(): { state: GameState; capital: City; joined: City; apart: City } {
  const state = bareState(20, 10);
  const capital = town(state, 2, 4, 8);
  const joined = town(state, 8, 4, 8);
  const apart = town(state, 14, 4, 8);
  writeEstablishedPost(state, joined, 0);
  bumpRevision(state);
  return { state, capital, joined, apart };
}

const CURA = 'commerceOpenMarket';

const said = (id: string): string[] => describeCard(id as never).map((clause) => stripRefs(clause.text));

const OF_KIND: CardPaysEffect = {
  kind: 'pays',
  where: 'empire',
  basis: 'count',
  count: 'buildingsOfKind',
  building: 'aqueduct',
};

describe('the Expansionist batch E12: what a town holds', () => {
  it('gives an Aqueduct to a connected town and to the capital, and to no other town', () => {
    const { state, capital, joined, apart } = board();
    const aqueductLine = () => readCity(state, joined).lines.find((line) => line.step === 8 && line.building === 'aqueduct');
    // With no such card, a town holds what it built, and the list is its own.
    expect(townBuildings(state, joined)).toBe(joined.buildings);
    expect(townHoldsBuilding(state, joined, 'aqueduct')).toBe(false);
    expect(aqueductLine()).toBeUndefined();

    slot(state, 0, CURA);
    expect(townHoldsBuilding(state, joined, 'aqueduct')).toBe(true);
    expect(townBuildings(state, joined)).toEqual([...joined.buildings, 'aqueduct']);
    expect(aqueductLine()).toBeDefined();
    // The capital is a connected town; the third town is not.
    expect(townHoldsBuilding(state, capital, 'aqueduct')).toBe(true);
    expect(townHoldsBuilding(state, apart, 'aqueduct')).toBe(false);
    // Nothing is written: the town's own list is what it built.
    expect(joined.buildings).not.toContain('aqueduct');
    expect(cardHeldBuildings(state, joined)).toEqual([
      { building: 'aqueduct', card: CURA, source: `Order · ${orderDef(CURA as OrderId).name}` },
    ]);

    // Without the trading post the town no longer holds one.
    delete joined.posts;
    bumpRevision(state);
    expect(townHoldsBuilding(state, joined, 'aqueduct')).toBe(false);
    expect(aqueductLine()).toBeUndefined();
  });

  it('answers for the town owner\'s law only, and holds a built Aqueduct once', () => {
    const { state, joined } = board();
    // Another seat's card gives this seat's towns nothing.
    slot(state, 1, CURA);
    expect(townHoldsBuilding(state, joined, 'aqueduct')).toBe(false);
    slot(state, 0, CURA);
    expect(townHoldsBuilding(state, joined, 'aqueduct')).toBe(true);
    // A town that built one holds it once, and the card grants nothing there.
    addBuilding(state, joined, 'aqueduct');
    bumpRevision(state);
    expect(cardHeldBuildings(state, joined)).toEqual([]);
    expect(townBuildings(state, joined).filter((id) => id === 'aqueduct')).toHaveLength(1);
    // The card leaves its chair, and the town keeps what it built.
    unslotAll(state, 0);
    expect(townHoldsBuilding(state, joined, 'aqueduct')).toBe(true);
  });

  it('grants no wonder or empire building, and cuts a scope that asks about its own building', () => {
    const { state, joined } = board();
    // The rows are edited for this test only and put back after it.
    const row = orderDef(CURA as OrderId);
    const saved = row.effects;
    try {
      row.effects = [
        { kind: 'rule', rule: 'holdsBuilding', building: 'theMagnumOpus', scope: { test: 'connected' } },
        { kind: 'rule', rule: 'holdsBuilding', building: 'aqueduct', scope: { test: 'hasBuilding', building: 'aqueduct' } },
        { kind: 'rule', rule: 'holdsBuilding', building: 'granary', scope: { test: 'hasBuilding', building: 'granary' } },
      ];
      slot(state, 0, CURA);
      // The Opus is one of a kind; the aqueduct's scope asks for itself and
      // reads only what was built, so it grants nothing and does not loop.
      expect(cardHeldBuildings(state, joined)).toEqual([]);
      // A granary built is held already, so its row grants nothing either.
      addBuilding(state, joined, 'granary');
      bumpRevision(state);
      expect(cardHeldBuildings(state, joined)).toEqual([]);
    } finally {
      row.effects = saved;
    }
  });

  it('hands the leaf readings the town itself when no card grants anything', () => {
    const { state, joined } = board();
    expect(townShelf(state, joined)).toBe(joined);
    slot(state, 0, CURA);
    expect(townShelf(state, joined)).toEqual({ buildings: [...joined.buildings, 'aqueduct'] });
  });
});

describe('the Expansionist batch E12: what an Aqueduct does', () => {
  it('waters the town and adds the Aqueduct\'s growth, in a connected town only', () => {
    const { state, capital, joined, apart } = board();
    const sources = (city: City): string[] => explainGrowthPercent(state, city).map((line) => line.source);
    // The board is dry grassland, so every town pays the dry-site line.
    expect(sources(joined)).toContain('No fresh water');
    expect(sources(joined).some((source) => source.includes('Aqueduct'))).toBe(false);

    slot(state, 0, CURA);
    expect(sources(joined)).not.toContain('No fresh water');
    const growth = explainGrowthPercent(state, joined).filter((line) => line.source.includes('Aqueduct'));
    expect(growth).toEqual([{ source: 'Building · Aqueduct', percent: 15 }]);
    // The capital is a connected town, so it is watered too. The town with no
    // road keeps its thirst.
    expect(sources(capital)).not.toContain('No fresh water');
    expect(sources(apart)).toContain('No fresh water');
    expect(sources(apart).some((source) => source.includes('Aqueduct'))).toBe(false);

    // The water is read off what the town holds; the town's own list is dry.
    expect(cityIsWatered(townShelf(state, joined))).toBe(true);
    expect(cityIsWatered(joined)).toBe(false);
    // The building's own effects reach the town as a built one's do.
    expect(liveCityEffects(state, joined).some((entry) => entry.card === 'aqueduct')).toBe(true);
    expect(liveCityEffects(state, apart).some((entry) => entry.card === 'aqueduct')).toBe(false);
  });
});

describe('the Expansionist batch E12: the cards that ask about an Aqueduct', () => {
  it('admits the town to every scope and count that asks whether it has one', () => {
    const { state, joined, apart } = board();
    const scope = { test: 'hasBuilding', building: 'aqueduct' } as const;
    slot(state, 0, CURA);
    expect(cityScopeAdmits(state, joined, scope)).toBe(true);
    expect(cityScopeAdmits(state, apart, scope)).toBe(false);
    const card = CURA as OrderId;
    // The joined town and the capital, which is a connected town.
    expect(countOf(state, 0, card, OF_KIND)).toBe(2);
    expect(countOf(state, 0, card, { ...OF_KIND, within: 'city' }, joined)).toBe(1);
    expect(countOf(state, 0, card, { ...OF_KIND, within: 'city' }, apart)).toBe(0);
    // A held building was never raised, so a scope that asks its age refuses it.
    expect(cityScopeAdmits(state, joined, { ...scope, standingTurns: 1 })).toBe(false);
  });

  it('pays The Waterworks in a connected town', () => {
    // Batch DS3 gave The Waterworks a flat +3 happiness for each town with an
    // Aqueduct, and took Garden Cities' Aqueduct happiness away, so only The
    // Waterworks asks about an Aqueduct here now.
    const { state } = board();
    slot(state, 0, 'expansionistTheWaterworks');
    slot(state, 0, 'gardenCities');
    const paid = (card: string): number =>
      explainHappiness(state, 0)
        .filter((line) => line.card === card)
        .reduce((sum, line) => sum + line.value, 0);
    expect(paid('expansionistTheWaterworks')).toBe(0);
    expect(paid('gardenCities')).toBe(0);
    slot(state, 0, CURA);
    // The joined town and the capital count as holding an Aqueduct.
    expect(paid('expansionistTheWaterworks')).toBe(6);
    expect(paid('gardenCities')).toBe(0);
  });
});

describe('the Expansionist batch E12: what was built does not move', () => {
  it('leaves the upkeep, the build list and buying as they were', () => {
    const { state, joined } = board();
    const upkeep = JSON.stringify(explainBuildingUpkeep(state, 0));
    const build = buildError(state, 0, 'building', 'aqueduct', joined);
    const buy = purchaseError(state, 0, joined.id, { kind: 'building', id: 'aqueduct' }, 'gold');
    slot(state, 0, CURA);
    expect(townHoldsBuilding(state, joined, 'aqueduct')).toBe(true);
    expect(JSON.stringify(explainBuildingUpkeep(state, 0))).toBe(upkeep);
    expect(buildError(state, 0, 'building', 'aqueduct', joined)).toBe(build);
    expect(purchaseError(state, 0, joined.id, { kind: 'building', id: 'aqueduct' }, 'gold')).toBe(buy);
  });
});

/**
 * **The register** (CLAUDE.md: a source-reading register test is always core).
 * Two lists, each pinned exactly, so a new reader of a town's buildings has to
 * say which question it asks.
 */
const SOURCES = {
  ...import.meta.glob('../../../src/sim/*.ts', { eager: true, query: '?raw', import: 'default' }),
  ...import.meta.glob('../../../src/sim/yields/*.ts', { eager: true, query: '?raw', import: 'default' }),
  ...import.meta.glob('../../../src/sim/statecraft/*.ts', { eager: true, query: '?raw', import: 'default' }),
} as Record<string, string>;

/** `file › function` for each code line of the simulation, comments skipped. */
function codeLines(): { where: string; code: string }[] {
  const lines: { where: string; code: string }[] = [];
  const top = /^(?:export\s+)?(?:async\s+)?function\s+(\w+)|^(?:export\s+)?(?:const|let)\s+(\w+)/;
  for (const [path, text] of Object.entries(SOURCES).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const file = path.replace('../../../src/sim/', '');
    let current = '(top)';
    for (const line of text.split('\n')) {
      const named = top.exec(line);
      if (named) current = named[1] ?? named[2] ?? current;
      const trimmed = line.trim();
      if (trimmed.startsWith('*') || trimmed.startsWith('//') || trimmed.startsWith('/*')) continue;
      lines.push({ where: `${file} › ${current}`, code: line.replace(/\/\/.*$/, '') });
    }
  }
  return lines;
}

/**
 * **Every read of a town's own `buildings` list**, with how many reads each
 * function makes and why it reads the built list. Three kinds:
 *
 *   · **built**: the question is what was built, so a held building must not
 *     count. Score, upkeep, triumphs, wagers, purchase, the build list, the
 *     completion moment, a building's age and how it was paid for (reading 33);
 *   · **one of a kind**: a wonder or an empire building. A card never grants
 *     one (`cardHeldBuildings` refuses them), so the built list is the whole
 *     answer;
 *   · **shelf**: a reading handed a town's buildings by its caller. Every
 *     caller in the simulation hands `townShelf` or `townBuildings` (checked
 *     below), and a caller with no state (the bot, the interface) hands the
 *     town, which is what it built;
 *   · **reading**: the one reading itself.
 */
const BUILT_READERS: Record<string, { reads: number; why: string }> = {
  'religion.ts › riteDurationLines': { reads: 1, why: 'shelf: the duration includes buildings the town holds' },
  'tech.ts › pruneExtraBuildingQueues': {
    reads: 3,
    why: 'built: a finished empire building uses a copy, and a queued second copy of a built gold building leaves the queue when The New Exchange goes',
  },
  'independentTurns.ts › questGoals': { reads: 1, why: 'built: a quest asks for a building no town has built' },
  'independentTurns.ts › questStanding': { reads: 1, why: 'built: a quest asks for a building' },
  'buildingData.ts › (top)': { reads: 1, why: 'build the building catalog from data' },
  'buildingEffects.ts › buildingHappiness': { reads: 1, why: 'shelf: the meter hands `townBuildings` per town' },
  'buildingEffects.ts › buildingCityStat': { reads: 1, why: 'shelf' },
  'buildingEffects.ts › buildingCityHp': { reads: 1, why: 'shelf' },
  'buildingEffects.ts › cityIsWatered': { reads: 1, why: 'shelf' },
  'buildingEffects.ts › buildingRestoresMovementOn': { reads: 1, why: 'shelf' },
  'buildingEffects.ts › cityBuysWondersWithFaith': { reads: 1, why: 'shelf' },
  'buildingEffects.ts › cityQueueFloor': { reads: 1, why: 'shelf' },
  'buildingEffects.ts › cityKeepsRelics': { reads: 1, why: 'shelf' },
  'buildingEffects.ts › buildingAdjacentHeal': { reads: 1, why: 'shelf' },
  'buildingEffects.ts › buildingPurchaseDiscount': { reads: 1, why: 'shelf' },
  'buildingEffects.ts › buildingDemandRelief': { reads: 1, why: 'shelf' },
  'buildingEffects.ts › buildingRitePay': { reads: 1, why: 'shelf' },
  'buildingEffects.ts › buildingUnitUpkeepRebate': { reads: 1, why: 'shelf' },
  'buildingEffects.ts › buildingTileLines': { reads: 1, why: 'shelf' },
  // The Council screen, stage 2: the card stamp of a wonder finds the town
  // that holds it, then reads that town without it.
  'cardImpact.ts › ghostPair': { reads: 2, why: 'one of a kind: the town that holds a wonder, and that town without it' },
  // The In play screen, stage 3: the board without a set of pieces takes the
  // wonders among them out of the seat's towns.
  'cardImpact.ts › boardWithoutPieces': { reads: 3, why: 'one of a kind: the towns that hold the wonders set aside, and those towns without them' },
  'cities.ts › planQueueItem': { reads: 1, why: 'built: the build list drops a row the town has built' },
  'cities.ts › payGrants': { reads: 1, why: 'built: a completion grant skips a building the town has built' },
  'cities.ts › realiseItem': { reads: 1, why: 'built: whether another town of the seat already holds this kind' },
  'combat.ts › applyCombat': { reads: 2, why: 'one of a kind: the wonders a captured town holds' },
  'combat.ts › captureCity': { reads: 1, why: 'one of a kind: the wonders a capture counts' },
  // Bot batch BP7: a wonder whose holder has more chairs (The Forbidden City).
  'combat.ts › handOverCity': { reads: 1, why: 'one of a kind: a wonder in the town that opens chairs' },
  'commands.ts › validateQueue': { reads: 1, why: 'built: the build list refuses a row the town has built' },
  'commissions.ts › payCommission': { reads: 1, why: 'built: a reward building the town has built is skipped' },
  // Magisterial batch MG9, Commission: The Ideal City: how many wonders stand
  // in one town. No helper counts one town's wonders, and the `wonders` count
  // with `within: 'city'` reads the same list.
  'commissions.ts › townWonders': { reads: 1, why: 'one of a kind: the wonders in one town, for a commission' },
  // Bot batch BP7: a razed town takes its wonder's chair with it.
  'diplomacy.ts › razeCityAt': { reads: 1, why: 'one of a kind: a wonder in the town that opens chairs' },
  'purchase.ts › clausesBeforeTheBank': {
    reads: 2,
    why: 'built: buying refuses a building the town has built, and a row needs one built',
  },
  'religion.ts › placeRelicError': { reads: 1, why: 'built: whether an act has placed a relic here' },
  // `explainCityRenown`'s walk, which keeps the card or building behind each
  // line for the score's sources in play (schema 270).
  'renown.ts › cityRenownRows': { reads: 2, why: 'shelf: the building and legacy renown both use the shelf that the caller supplies' },
  'score.ts › explainScore': { reads: 1, why: 'built: the score' },
  'state.ts › addBuilding': { reads: 2, why: 'built: the one writer' },
  // The New Exchange (the Commerce Doctrines of 2026-12-16): a second copy is
  // a second copy of a building the town built, never of one a card grants.
  'state.ts › addBuildingCopy': { reads: 1, why: 'built: a second copy needs the first one built' },
  'state.ts › buildingBank': { reads: 1, why: 'built: how a building was paid for' },
  'state.ts › buildingAge': { reads: 1, why: 'built: a building\'s age (a held one has none)' },
  'state.ts › wondersHeldBy': { reads: 1, why: 'one of a kind: the wonders an empire holds' },
  'statecraft/evaluator.ts › buildingRelicOffer': { reads: 1, why: 'built: placing a relic requires a completed building' },
  'statecraft/evaluator.ts › buildLiveEffects': {
    reads: 1,
    why: 'one of a kind: the empire walk, which may not ask the law it is building',
  },
  'cities.ts › shareCapitalBuilding': { reads: 1, why: 'built: a town that has built the building gains no second one (The Inward Roads)' },
  'statecraft/evaluator.ts › cityScopeAdmits': {
    reads: 3,
    why: 'one of a kind: `hasWonder`, with and without an age, and `hasEmpireBuilding`',
  },
  'statecraft/evaluator.ts › ghostWorksInTown': { reads: 1, why: 'one of a kind: each built wonder counts as a great work' },
  'statecraft/evaluator.ts › wonderWorkYieldLines': { reads: 1, why: 'one of a kind: the yield lists are per built wonder' },
  'statecraft/evaluator.ts › rawCountOf': {
    reads: 4,
    why: 'one of a kind (wonders in a town or empire and empire buildings), and built (`purchasedBuildings`, how it was paid for)',
  },
  // Batch DT13: the count itself still goes through `townBuildings`. This read only
  // adds a preview's building to a copy of the town for that count to ask.
  'statecraft/evaluator.ts › countedHexRows': { reads: 1, why: 'built: a preview adds a row to what was built' },
  'statecraft/evaluator.ts › followingCount': { reads: 1, why: 'one of a kind: towns with a wonder' },
  'statecraft/evaluator.ts › groundFactsFor': { reads: 1, why: 'one of a kind: a wonder\'s centre' },
  'statecraft/evaluator.ts › cardHeldBuildings': { reads: 1, why: 'reading: a building the town built is no grant' },
  'statecraft/evaluator.ts › townBuildings': { reads: 2, why: 'reading' },
  'statecraft/evaluator.ts › secondBuildingCopyOpen': {
    reads: 1,
    why: 'built: The New Exchange offers a second copy only of a building the town built',
  },
  'statecraft/evaluator.ts › townShelf': { reads: 1, why: 'reading' },
  'statecraft/evaluator.ts › wondersForCards': { reads: 1, why: 'one of a kind: the wonders in one town, for the cards' },
  // The Colonial Charters (the Expansionist build of 2026-12-18) copy the public
  // works the capital built. A building a card grants the capital is no stone
  // to copy.
  'statecraft/evaluator.ts › cardFoundingRider': { reads: 1, why: 'built: the public works the capital raised' },
  // `tech.ts › buildError` read the list for a parent building until
  // 2026-12-21, when no building needed another.
  'tech.ts › oneToARealmError': {
    reads: 2,
    why: 'built: the build list, one to a realm (moved out of `buildError` by Scientific batch S8)',
  },
  'tech.ts › extraCopiesWith': {
    reads: 2,
    why: 'built: the great houses standing or queued, for The Second Seat; one read is the replacement queue',
  },
  'tech.ts › buildingYieldDelta': { reads: 1, why: 'built: the build list\'s preview skips a town that built it' },
  'triumphs.ts › standingHolds': { reads: 1, why: 'one of a kind: wonders in one town, for a triumph' },
  'upkeep.ts › explainBuildingUpkeep': { reads: 1, why: 'built: maintenance' },
  'yields/hex.ts › cityContext': { reads: 1, why: 'shelf: reads the `townShelf` it took' },
  'yields/town.ts › foldCityAllocation': { reads: 2, why: 'the hypothetical building contributes to Great Work bonuses' },
  'yields/town.ts › explainBuildingPreview': {
    reads: 2,
    why: 'built: the build list, and the what-if adds the candidate to what was built',
  },
};

/**
 * **Every reader moved to the one reading** (`townBuildings`,
 * `townHoldsBuilding`, `townShelf`): the readers of a building's effect.
 */
const MOVED_READERS: Record<string, string> = {
  'religion.ts › riteDurationLines': 'duration bonuses from buildings the town holds',
  'statecraft/evaluator.ts › heldKindCount': 'whether a town holds a kind, for The New Rome',
  'statecraft/evaluator.ts › groundFactsFor': 'the town beside this hex holds the specified building',
  'statecraft/evaluator.ts › combatConditionHolds': 'whether the town that owns this hex holds the building (the Bastion)',
  'arrival.ts › arriveOnTile': 'the herds a town keeps (`buildingRestoresMovementOn`)',
  'cities.ts › explainGrowthPercent': 'the water (`cityIsWatered`)',
  'cities.ts › explainTilePurchase': 'the local gold buying power from the Assay House',
  'cities.ts › realiseItem': 'the keep a town takes off its pieces (`buildingUnitUpkeepRebate`)',
  'combat.ts › cityWallsStrength': 'the walls (`buildingCityStat`)',
  'combat.ts › planCombat': 'the walls and the hit points',
  'combat.ts › captureCity': 'the hit points of a captured town',
  'combat.ts › capturedCityHealth': 'the shared wall health after a projected or real capture',
  'combat.ts › healCities': 'the hit points a town heals to',
  'combat.ts › runWallGuns': 'the walls a town shoots from (The Wall Guns)',
  'combat.ts › wallShotDefence': 'the hit points of the town that shoots',
  'commands.ts › applySetCityProduction': 'the queue floor',
  'guilds.ts › explainGuildInflow': 'the renown that fills the guild bar',
  'guilds.ts › runGuilds': 'the family the next guildsman joins',
  'meters.ts › explainHappiness': 'the happiness and the demand relief',
  'meters.ts › buildingCapacity': 'the authority capacity',
  'purchase.ts › faithBankOpen': 'the faith bank a building opens, and buying a wonder with faith',
  'purchase.ts › applyRiders': 'the discount on purchases',
  'greatWork.ts › workPurchaseModifiers': 'the capital building discounts on Great Work points',
  'purchase.ts › clausesBeforeTheBank': 'buying a wonder with faith, and the queue floor',
  'religion.ts › payRiteBuildings': 'what a rite pays',
  'religion.ts › placeRelicError': 'the cathedral a relic is kept in',
  'religion.ts › pressureWalk': 'the temple',
  'religion.ts › templeShare': 'the temple',
  'renown.ts › explainRenownByTown': 'the renown',
  'resourceEffects.ts › matchingBuildings': 'a luxury that pays per building of a category',
  // `explainRouteYieldBetween`'s body since Commerce batch T3, which gave it a
  // label argument for The Return Leg's copy.
  'routeYields.ts › routeLinesBetween': 'the buildings a caravan counts',
  'statecraft/evaluator.ts › cityBuildingEffects': 'the building\'s own effects (a `liveEffects` source)',
  'statecraft/evaluator.ts › buildingsOfCategoryIn': 'the `buildingsOfCategory` scope and count',
  'statecraft/evaluator.ts › countsAsBuildings': 'the buildings a small-set rule counts as another category',
  'statecraft/evaluator.ts › cityScopeAdmits': '`hasBuilding` and `hasBuildingYielding`',
  'statecraft/evaluator.ts › rawCountOf':
    '`buildingsOfKind`, `buildingsInCity`, `buildingsOfCategories`, `defensiveBuildings`, `distinctBuildingCategories`, `publicWorks`, `buildingsSupplying`',
  // Batch R2b: a building's package carries card and luxury lines only for a
  // building the town holds.
  'statecraft/evaluator.ts › buildingPackage': 'whether the town holds the building',
  'statecraft/evaluator.ts › followingCount': 'the following towns with a building, and their shelves',
  'statecraft/evaluator.ts › explainCardCityYields': 'a `pays` mirror over a shelf',
  'statecraft/evaluator.ts › buildingProductionBonusMatches': 'the building The Capital’s Example checks in the capital',
  'statecraft/evaluator.ts › townHoldsBuilding': 'the reading',
  'statecraft/evaluator.ts › townShelf': 'the reading',
  'statecraft/evaluator.ts › publicWorksInTown': 'public works a town holds',
  // The Expansionist build of 2026-12-18.
  'statecraft/evaluator.ts › ownPublicWorkKinds': 'the kinds of public work a town holds',
  'statecraft/evaluator.ts › sharedWorkLines': 'the public works The Same Track shares by road',
  'statecraft/evaluator.ts › cardPressureSources': 'a building\'s pressure',
  'trade.ts › explainRouteSlots': 'the route slots',
  'healing.ts › keepHealLines': 'the heal beside a town',
  'visibility.ts › ownSources': 'the sight',
  'yields/hex.ts › cityContext': 'the ground\'s lines and the irrigation',
  'yields/town.ts › explainCityBuildings': 'the building lines of the town fold (steps 8 and 9)',
  'yields/town.ts › explainCity': 'includes granted buildings when the city reuses their printed yields',
  'yields/town.ts › productionModifiers': 'the buildings\' production bonuses',
};

/** The readings that are handed a town's buildings, and so must be handed what it holds. */
const SHELF_READINGS = [
  'buildingHappiness',
  'buildingCityStat',
  'buildingCityHp',
  'cityIsWatered',
  'buildingsIrrigate',
  'buildingRestoresMovementOn',
  'cityBuysWondersWithFaith',
  'cityQueueFloor',
  'cityKeepsRelics',
  'buildingAdjacentHeal',
  'buildingPurchaseDiscount',
  'buildingDemandRelief',
  'buildingRitePay',
  'buildingUnitUpkeepRebate',
  'buildingTileLines',
  'explainCityRenown',
  'cityRenownRows',
  'explainCityMaxHp',
  'cityMaxHp',
  'guildShares',
  'nextGuildFamily',
];

describe('the Expansionist batch E12: the register of readers', () => {
  it('reads a town\'s own list only where the question is what was built', () => {
    const reads = /(\w+|\))\??!?\.buildings\b/g;
    const notTowns = new Set(['BUILDING_DATA', 'unlocks', 'rider']);
    const found: Record<string, number> = {};
    for (const { where, code } of codeLines()) {
      for (const match of code.matchAll(reads)) {
        if (notTowns.has(match[1]!)) continue;
        found[where] = (found[where] ?? 0) + 1;
      }
    }
    const pinned = Object.fromEntries(Object.entries(BUILT_READERS).map(([key, row]) => [key, row.reads]));
    expect(found).toEqual(pinned);
  });

  it('moves every reader of a building\'s effect to the one reading', () => {
    const calls = /\b(townBuildings|townHoldsBuilding|townShelf)\(/g;
    const found = new Set<string>();
    for (const { where, code } of codeLines()) {
      for (const match of code.matchAll(calls)) {
        if (new RegExp(`function\\s+${match[1]}\\(`).test(code)) continue;
        found.add(where);
      }
    }
    expect([...found].sort()).toEqual(Object.keys(MOVED_READERS).sort());
  });

  it('hands every reading in the simulation what the town holds', () => {
    // The text of each call's arguments, by matching brackets over the joined
    // source, so a call split over several lines is read whole.
    const text = codeLines()
      .map((line) => line.code)
      .join('\n');
    const call = new RegExp(`\\b(${SHELF_READINGS.join('|')})\\(`, 'g');
    const bad: string[] = [];
    let total = 0;
    for (const match of text.matchAll(call)) {
      const before = text.slice(Math.max(0, match.index! - 9), match.index!);
      if (before.endsWith('function ')) continue;
      let depth = 1;
      let end = match.index! + match[0].length;
      while (depth > 0 && end < text.length) {
        if (text[end] === '(') depth += 1;
        if (text[end] === ')') depth -= 1;
        end += 1;
      }
      const args = text.slice(match.index! + match[0].length, end - 1);
      total += 1;
      if (!/\btownShelf\(|\btownBuildings\(|\bshelf\b/.test(args)) bad.push(`${match[1]}(${args})`);
    }
    expect(total).toBeGreaterThan(25);
    expect(bad).toEqual([]);
  });
});

describe('the Expansionist batch E12: the row', () => {

  it('says what it does in plain words', () => {
    expect(said(CURA)).toEqual(['every connected city counts as having an Aqueduct']);
  });
});

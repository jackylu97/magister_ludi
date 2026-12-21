import { useFixtures } from '../sim/ledgerScreenFixtures';
useFixtures();
/**
 * The Ledger: where this turn's yield comes from, one yield at a time.
 *
 * The simple Ledger (design 2, `docs/flags.md`, the lines on the simple Ledger,
 * 2026-11-27): six tabs, one list of twelve source headings with one figure each,
 * and for gold the three costs. Three kinds of test, as before. The **reading**
 * is a fold over the state and is driven for real. The **register** is a walk
 * over every id the game can hand a breakdown line. The drawing lives in
 * browser-only code and this suite has no DOM, so it is checked by reading the
 * source and the stylesheet, and by the pure builder the screen and the top
 * bar's card both draw from (`ledgerViewOf`).
 *
 * What is guarded here:
 *
 *   1. **The list disagreeing with the chip that opened it.** The fifteen
 *      lines of `explainLedgerSheet` must add up to `readEmpire`'s figure,
 *      voice by voice, on every bench, and the printed column must add up to
 *      the printed total.
 *   2. **A source falling into the wrong heading.** The eight classes are split
 *      only where the screen asks for it (the land into the land and
 *      resources, the deck into government and Orders) and the three costs are
 *      taken only out of the classes their lines are filed under.
 *   3. **A source quietly falling to "other".** Every id in every table is
 *      walked, and every label `explainEmpireGold` can emit is read out of its
 *      own source.
 *   4. **A card paying a figure the sheet credits to somebody else** (ruling
 *      jj, 2026-09-07): the crediting is pinned on the arithmetic and on the
 *      seams where the card id is handed on.
 *   5. **The removed parts coming back.** No graph, no session curve, no
 *      lifetime tally, no light paper, no coloured bar on a row, a tab or the
 *      top of a panel.
 */

import { describe, expect, it } from 'vitest';

import {
  EMPIRE_GOLD_CLASS,
  LEDGER_CARD_HINT,
  LEDGER_CLASSES,
  LEDGER_LINE_NAME,
  LEDGER_TOTAL_NAME,
  LEDGER_VOICES,
  UPKEEP_VOICE,
  type LedgerClass,
  classifyCard,
  classifyEmpireGold,
  classifyEmpireLine,
  classifyPercent,
  explainLedger,
  flatsByClass,
  foldLedgerBag,
  ledgerFigure,
  ledgerViewOf,
  percentWeights,
  shareGain,
  shareOut,
  signedLedgerFigure,
  wholeParts,
} from '../../src/ui/ledgerScreen';
import {
  EMPIRE_GOLD_COST,
  LEDGER_COSTS,
  LEDGER_HEADINGS,
  type LedgerSheetKey,
  type LedgerSheetLine,
  explainDeckLedger,
  explainLedgerSheet,
  foldLedgerIncome,
  foldLedgerSheet,
} from '../../src/sim/ledgerFold';
import { explainEmpireGold } from '../../src/sim/empireGold';
import { roundYield } from '../../src/sim/yieldFormat';
import { type CityYields } from '../../src/sim/cities';
import { isDoctrineId, isGovernmentId } from '../../src/sim/statecraftData';
import { readEmpire } from '../../src/sim/readings';
import { readCity } from '../../src/sim/readings';
import {
  foundCityAt,
} from '../../src/sim/cities';
import {
  explainCardBuildingYields,
  explainCity,
  foldCity,
} from '../../src/sim/yields/town';
import {
  collectYields,
  explainEmpireLines,
} from '../../src/sim/yields/empire';
import { applyCommand } from '../../src/sim/commands';
import { foldRouteYield, senderRouteYields } from '../../src/sim/trade';
import { createUnit } from '../../src/sim/state';
import { at, bareState } from '../sim/improvementHelpers';
import type { CardEffect, CardId } from '../../src/sim/statecraftData';
import { orderDef } from '../../src/sim/statecraftData';
import { DOCTRINE_IDS, GOVERNMENT_IDS, ORDER_IDS } from '../../src/sim/statecraftData';
import { ALL_BELIEF_IDS, CONSECRATION_IDS, RITE_IDS } from '../../src/sim/religionData';
import { GREAT_PERSON_IDS } from '../../src/sim/greatPeopleData';
import { BUILDING_IDS, isWonder } from '../../src/sim/buildingData';
import { TECH_IDS } from '../../src/sim/techData';
import { PROJECT_IDS } from '../../src/sim/projectData';
import {
  BEAD_GRANT_IDS,
} from '../../src/sim/beadData';
import type { City, GameState } from '../../src/sim/state';
import { bumpRevision, playerById } from '../../src/sim/state';
import { deficitPercent, happinessOf } from '../../src/sim/meters';
import { RULES } from '../../src/sim/rulesData';
import { found, game } from '../sim/statecraftHelpers';

const SOURCES = {
  ...(import.meta.glob('../../src/ui/*.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
  ...(import.meta.glob('../../src/ui/ledgerScreen.css', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
  ...(import.meta.glob('../../src/{main.ts,style.css}', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
  // The layers by name since batch E3b: the evaluator's own file, the town's
  // percent list and the hex's breakdown are three files now, and each register
  // below reads the one that owns its claim.
  ...(import.meta.glob(
    '../../src/sim/{empireGold.ts,ledgerFold.ts,statecraft/evaluator.ts,cities.ts,yields/town.ts,yields/hex.ts}',
    {
      query: '?raw',
      import: 'default',
      eager: true,
    },
  ) as Record<string, string>),
  ...(import.meta.glob('../../index.html', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
};

function raw(file: string): string {
  const key = Object.keys(SOURCES).find((path) => path.endsWith(`/${file}`));
  if (key === undefined) throw new Error(`${file} was not globbed`);
  return SOURCES[key]!;
}

/** One file's source with its comments taken out — the prose explains the rules. */
function source(file: string): string {
  return raw(file)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/**
 * One function's body, between two anchors that are themselves the register: a
 * renamed neighbour fails here rather than silently widening the window.
 */
function region(text: string, from: string, to: string): string {
  const start = text.indexOf(from);
  expect(start, from).toBeGreaterThan(-1);
  const end = text.indexOf(to, start + from.length);
  expect(end, to).toBeGreaterThan(start);
  return text.slice(start, end);
}

/**
 * A seat with a town, a market, a wonder, a slotted Order and a belief — one of
 * every class the bands split on, so "the parts sum to the total" is a claim
 * about a bar with something in every slice rather than about an empty one.
 */
function bench(): { state: GameState; playerId: number } {
  const made = game();
  const state = made.state;
  const city = found(state, 0);
  // Five citizens produce fractional science, which the ledger must preserve.
  city.population = 5;
  city.buildings.push('monument', 'library');
  bumpRevision(state);
  const wonder = BUILDING_IDS.find((id) => isWonder(id));
  if (wonder) city.buildings.push(wonder);
  bumpRevision(state);
  const player = playerById(state, 0)!;
  const sc = player.statecraft;
  // An Order that pays a yield in every town — the point of the bench is a bar
  // with something in the deck's slice, not a bar with a war bonus in it.
  const order = 'commerceOpenMarket' as (typeof ORDER_IDS)[number];
  if (!sc.orders.includes(order)) sc.orders.push(order);
  sc.slots.push({ card: order, sealedUntil: state.turn });
  bumpRevision(state);
  // **And one of the seven `buildingYieldPercent` Orders**, over the library the
  // bench just built. `explainCardBuildingYields` is the eleventh summand of
  // `explainCity` and the mirror below simply did not walk it; a bench with no
  // such card in it is a bench that cannot tell.
  const scrivened = 'commerceSaltTithes' as (typeof ORDER_IDS)[number];
  if (!sc.orders.includes(scrivened)) sc.orders.push(scrivened);
  sc.slots.push({ card: scrivened, sealedUntil: state.turn });
  bumpRevision(state);
  // **And a card that pays nothing but a percentage** (Rule input 3, a
  // quarter more science in the capital). The ruling of 2026-09-07: until it
  // landed, this card printed a figure on its own face and added nothing at all
  // to "your cards", because a town's multiplied gain was credited to whoever
  // had put the base flats there. A bench with no such card in it cannot tell.
  const lamp = 'travellersLetters' as (typeof ORDER_IDS)[number];
  if (!sc.orders.includes(lamp)) sc.orders.push(lamp);
  sc.slots.push({ card: lamp, sealedUntil: state.turn });
  bumpRevision(state);
  player.pantheon = { beliefs: [ALL_BELIEF_IDS[0]!], rungs: 1 };
  bumpRevision(state);
  return { state, playerId: 0 };
}

/**
 * A town whose worked hexes are **dressed by cards** — three hills an Order
 * pays on and a desert a belief pays on.
 *
 * The tile half of the same ruling, and it needs a hand-built board rather than
 * the duel bench: what has to be shown is a card paying on ground the town
 * actually works, and a generated map's start is whatever the seed made of it.
 *
 * The later Order pools lean on `tileYield` where the early ones lean on
 * `cityYields` (the user, 2026-09-07: *"I think it may just be that the age 3
 * and onwards orders are not being counted in the display total"*), so this is
 * the bench that says whether a late deck reads as a deck at all.
 */
function tileCardBench(): { state: GameState; city: City; playerId: number } {
  const state = bareState(16, 9);
  state.wars = [];
  const city = foundCityAt(state, 0, at(state, 4, 4));
  const hills = [at(state, 4, 3), at(state, 5, 4)];
  // Farmed hills since the user's nerf of 2026-09-15 (`docs/flags.md` (iiiii)):
  // the card pays a farm on a hill, not the hill.
  for (const tile of hills) { tile.hills = true; tile.improvement = 'farm'; }
  const desert = at(state, 3, 4);
  desert.terrain = 'desert';
  city.population = 3;
  city.workedTiles = [...hills, desert].map((tile) => ({ col: tile.col, row: tile.row }));
  const player = playerById(state, 0)!;
  const sc = player.statecraft;
  // +2🌾 on every farmed hill — a card whose whole payment is on the ground.
  const terraces = 'thePathfindersCompany' as (typeof ORDER_IDS)[number];
  if (!sc.orders.includes(terraces)) sc.orders.push(terraces);
  sc.slots.push({ card: terraces, sealedUntil: state.turn });
  bumpRevision(state);
  // And a belief that pays on ground too, so "a card's line" is not quietly
  // read as "the deck's line": the Desert Fathers' faith is religion's.
  player.pantheon = { beliefs: ['desertFathers' as (typeof ALL_BELIEF_IDS)[number]], rungs: 1 };
  bumpRevision(state);
  return { state, city, playerId: 0 };
}

/**
 * A seat whose caravan is abroad — the empire-scale half of a route, which
 * belongs to no town and is banked once a turn on the luxuries' own seam.
 *
 * Two seats at peace who have met, a market in the sending town, and a route
 * running from it to the neighbour's. Built on `bareState` rather than on the
 * duel game above because what is wanted is a *known* foreign route and nothing
 * else: the point of the bench is that a figure the phase banks reaches the two
 * surfaces, and a world with no route at all would pin nothing.
 */
function foreignRouteBench(): { state: GameState; playerId: number } {
  const state = bareState(16, 9);
  // At peace, and no truce: `bareState` seats the war register full.
  state.wars = [];
  const home = foundCityAt(state, 0, at(state, 3, 4));
  const partner = foundCityAt(state, 1, at(state, 10, 4));
  home.buildings.push('market', 'library');
  bumpRevision(state);
  home.population = 5;
  partner.population = 4;
  const trader = createUnit(state, 0, 'trader', 3, 4);
  // Met, by the clause that needs no paper: a piece of theirs where this seat
  // can see it.
  createUnit(state, 1, 'worker', 3, 3);
  const sent = applyCommand(state, {
    type: 'startRoute',
    playerId: 0,
    unitId: trader.id,
    fromCityId: home.id,
    toCityId: partner.id,
  });
  expect(sent.ok).toBe(true);
  return { state, playerId: 0 };
}

// --- band 1: the fold -------------------------------------------------------

describe('the reading', () => {
  it('adds up, voice by voice, to the very figure the chip beside it prints', () => {
    // The whole bargain of the sheet: it is `readEmpire`' summands, never a
    // second derivation of `readEmpire`. A band that disagreed with the top bar
    // would be a band contradicting the number the player clicked to open it.
    const { state, playerId } = bench();
    const headline = readEmpire(state, playerId).totals;
    for (const voice of explainLedger(state, playerId)) {
      expect(voice.total, voice.key).toBe(headline[voice.key]);
      let parts = 0;
      for (const cls of LEDGER_CLASSES) parts += voice.byClass[cls];
      expect(parts, `${voice.key} parts`).toBe(voice.total);
    }
  });

  /**
   * **A board where the empire stage is actually standing** (batch H19). The
   * benches above sit under water — a town of five citizens asks for more than
   * the palace supplies — so neither of them carries a positive tier, and a
   * sheet that dropped the empire's multiplication would agree with a top bar
   * that had dropped it too. This one is a single-citizen capital over the first
   * contentment tier with an Order paying the realm three beakers: the stage
   * pays 0.3 of them, the sheet has to carry it, and the bank has to agree.
   */
  it('carries the empire stage, into “other”, and still agrees with the bank', () => {
    const held = orderDef('theMineralTrade').effects;
    try {
      (orderDef('theMineralTrade') as { effects: CardEffect[] }).effects = [
        { kind: 'pays', where: 'empire', science: 3 },
      ];
      const g = game();
      found(g.state, 0);
      const sc = playerById(g.state, 0)!.statecraft;
      sc.orders.push('theMineralTrade');
      sc.slots[0] = { card: 'theMineralTrade', sealedUntil: g.state.turn };
      bumpRevision(g.state);

      const stage = explainEmpireLines(g.state, 0).filter((line) => line.origin === 'stage');
      expect(stage.length, 'the tier is standing').toBeGreaterThan(0);

      const headline = readEmpire(g.state, 0).totals;
      const reading = explainLedger(g.state, 0);
      for (const voice of reading) {
        expect(voice.total, voice.key).toBe(headline[voice.key]);
        let parts = 0;
        for (const cls of LEDGER_CLASSES) parts += voice.byClass[cls];
        expect(parts, `${voice.key} parts`).toBe(voice.total);
      }
      // And the money: the pools move by the headline the sheet is a split of.
      const player = playerById(g.state, 0)!;
      const opened = player.sciencePool;
      collectYields(g.state);
      expect(player.sciencePool - opened).toBeCloseTo(headline.science, 10);
    } finally {
      (orderDef('theMineralTrade') as { effects: CardEffect[] }).effects = held as CardEffect[];
    }
  });

  it('is what the resolution actually banks, not merely what the strip says', () => {
    // **The pin that was missing.** Until 2026-09-06 the only guard compared the
    // two surfaces to *each other*, so when both left out the sender's foreign
    // routes they were wrong together and agreed about it. The honest reading is
    // the bank: run the phase and watch the pools move.
    //
    // The four banked voices only — food goes to a basket and hammers to
    // another, and neither is a pool a player can spend.
    const { state, playerId } = foreignRouteBench();
    // A route that actually pays, or the fixture proves nothing.
    const abroad = foldRouteYield(senderRouteYields(state, playerId));
    expect(abroad.gold).toBeGreaterThan(0);

    // One resolution first, so the citizens are seated where the *next* one will
    // find them: `collectYields` re-seats before it prices, and a headline read
    // against an older assignment would differ for a reason that is not the
    // subject here.
    collectYields(state);
    const purse = (): Record<string, number> => {
      const player = playerById(state, playerId)!;
      return {
        gold: player.gold,
        science: player.sciencePool,
        culture: player.culturePool,
        faith: player.faithPool,
      };
    };
    const opened = purse();
    const headline = readEmpire(state, playerId).totals;
    const reading = explainLedger(state, playerId);
    collectYields(state);
    const closed = purse();

    for (const key of ['gold', 'science', 'culture', 'faith'] as const) {
      expect(closed[key]! - opened[key]!, `${key} banked`).toBe(headline[key]);
      // And the sheet agrees with the strip it was opened from, on the same
      // bench — the older claim, kept, now that both are pinned to the money.
      expect(reading.find((voice) => voice.key === key)!.total, `${key} sheet`).toBe(headline[key]);
    }
  });

  it('mirrors `explainCity`’s own flats, summand for summand', () => {
    // The eight classes are a partition of the town's own list now (batch E2),
    // so this is the partition's own guard: a line reaching `explainCity` without
    // a class, or a class the bag has no bucket for, would not throw — it would
    // quietly drop a summand out of the sheet while the totals still added up.
    const { state } = bench();
    // The bench has to carry the two things the mirror was blind to, or this is
    // a guard that passes on the tree it was meant to catch: a card taking a
    // share of a building's yield, and a town whose population is odd.
    const town = state.cities.find((city) => city.ownerId === 0)!;
    expect(explainCardBuildingYields(state, town).length).toBeGreaterThan(0);
    expect(town.population % 2).toBe(1);

    for (const city of state.cities) {
      if (city.ownerId !== 0) continue;
      const flats = foldLedgerBag(flatsByClass(readCity(state, city).lines));
      const quote = explainCity(state, city);
      for (const key of ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const) {
        expect(flats[key], `${city.name} ${key}`).toBe(quote.flats[key]);
      }
    }
  });

  it('puts the deck’s share of a building in the deck’s own slice', () => {
    // The eleventh summand is not merely *counted* now, it is classified: a
    // card's half again on a library is the card's, and folding it into
    // "buildings" would have made the sheet answer its own question wrongly
    // while still adding up.
    const { state } = bench();
    const town = state.cities.find((city) => city.ownerId === 0)!;
    const shares = explainCardBuildingYields(state, town);
    const paid = shares.reduce((sum, line) => sum + line.science, 0);
    expect(paid).toBeGreaterThan(0);
    // Every such line names the card that spoke, which is what the classifier
    // reads — a line with no card would land in "buildings" by the fallback.
    expect(shares.every((line) => line.card !== undefined)).toBe(true);

    const held = flatsByClass(readCity(state, town).lines).deck.science;
    // Take the card out of the slot and the deck's slice falls by exactly what
    // the card was paying, with nothing appearing anywhere else.
    const sc = playerById(state, 0)!.statecraft;
    sc.slots = sc.slots.filter((entry) => entry?.card !== 'commerceSaltTithes');
    // **The world moved** (batch E2): a card taken out of a chair by hand is what
    // `unslotOrder` does through the reducer, and every reading on this sheet is
    // remembered under `state.revision`. A bench that mutates by hand says so the
    // way a command does — `GameState.revision`'s stated contract.
    bumpRevision(state);
    expect(explainCardBuildingYields(state, town)).toEqual([]);
    expect(held - flatsByClass(readCity(state, town).lines).deck.science).toBe(paid);
  });

  it('finds the deck’s own slice', () => {
    const { state, playerId } = bench();
    const reading = explainLedger(state, playerId);
    // Something, somewhere, is the deck's: the bench slots an Order that pays a
    // coin in every town.
    const deck = reading.reduce((sum, voice) => sum + voice.byClass.deck, 0);
    expect(deck).not.toBe(0);
  });
});

// --- band 1: who earned the multiplied gain ---------------------------------

/** The gain a town banked over its own flats, on one voice. */
function gainOf(state: GameState, city: City, key: 'science' | 'production' | 'faith'): number {
  const quote = explainCity(state, city);
  const banked = foldCity(state, city, [], city.queue[0], quote);
  return banked[key] - foldLedgerBag(flatsByClass(readCity(state, city).lines))[key];
}

describe('the gain, and who supplied it', () => {
  it('classifies a percentage by what put it there, never by its words', () => {
    // The four handles a percentage can carry. A building's own `percentYields`
    // clause reaches the list as a **card** (`cityBuildingEffects` is one of
    // `liveEffects`' sources), so the stones are split by `isWonder` inside
    // `classifyCard` and no arm here has to know one from the other.
    const percent = { source: 'x', yield: 'science' as const, percent: 10, stage: 'city' as const };
    expect(classifyPercent({ ...percent, card: 'travellersLetters' as CardId })).toBe('deck');
    expect(classifyPercent({ ...percent, card: 'forum' as CardId })).toBe('buildings');
    expect(classifyPercent({ ...percent, card: 'machuPicchu' as CardId })).toBe('wonders');
    expect(classifyPercent({ ...percent, card: 'desertFathers' as CardId })).toBe('religion');
    expect(classifyPercent({ ...percent, resource: 'gems' })).toBe('tiles');
    // A meter tier is the empire's mood and the arrears are its debts: neither
    // is a thing a player built, and `other` is the class that means that.
    expect(classifyPercent({ ...percent, meter: 'happiness' })).toBe('other');
    expect(classifyPercent({ source: 'Treasury in debt', yield: 'science', percent: -25, stage: 'empire' })).toBe('other');
    // And the hammers behind a build, which never pass the card evaluator.
    expect(classifyPercent({ source: 'Barracks', percent: 10, stage: 'city', building: 'barracks' })).toBe('buildings');
    expect(classifyPercent({ source: 'Marble', percent: 15, stage: 'city', resource: 'marble' })).toBe('tiles');
  });

  it('shares a gain in proportion, and never credits a penalty with one', () => {
    // Weighted by magnitude among the lines pushing the *same way* the town
    // moved. A +20 beside a +10 takes two thirds.
    const both = shareGain(30, [
      { into: 'deck', percent: 20 },
      { into: 'buildings', percent: 10 },
    ]);
    expect(both.deck).toBe(20);
    expect(both.buildings).toBe(10);
    // The same-sign rule: arrears took nothing *away* from a town that went up,
    // so arrears earn none of the rise. Weighting by magnitude alone would have
    // made a penalty look like a source of science.
    const mixed = shareGain(10, [
      { into: 'deck', percent: 25 },
      { into: 'other', percent: -25 },
    ]);
    expect(mixed.deck).toBe(10);
    expect(mixed.other).toBe(0);
    // And the other way: a loss is shared among the lines that took it.
    const loss = shareGain(-8, [
      { into: 'deck', percent: 25 },
      { into: 'other', percent: -25 },
    ]);
    expect(loss.other).toBe(-8);
    expect(loss.deck).toBe(0);
  });

  it('hands a gain nobody supplied to “other”, and always adds up', () => {
    expect(shareGain(5, []).other).toBe(5);
    // Every share carries the sign of the total it is part of — a stacked bar
    // whose parts point both ways is not a reading of anything.
    expect(shareGain(5, [{ into: 'deck', percent: -10 }]).other).toBe(5);
    for (const gain of [0, 7, -13, 1001]) {
      const shares = shareGain(gain, [
        { into: 'deck', percent: 25 },
        { into: 'buildings', percent: 10 },
        { into: 'other', percent: -25 },
      ]);
      let sum = 0;
      for (const cls of LEDGER_CLASSES) sum += shares[cls];
      expect(sum, `gain ${gain}`).toBeCloseTo(gain, 9);
    }
  });

  it('gives a card that pays only a percentage a slice of its own', () => {
    // The ruling, end to end (`docs/flags.md`, jj). Rule input 3 pays no
    // flats at all — a quarter more science in the capital and nothing else —
    // so under the old reading its whole worth was credited to the library and
    // the citizens whose beakers it multiplied.
    const { state, playerId } = bench();
    const town = state.cities.find((city) => city.ownerId === playerId)!;
    const sc = playerById(state, playerId)!.statecraft;
    const deckOf = (): number =>
      explainLedger(state, playerId).find((voice) => voice.key === 'science')!.byClass.deck;
    const totalOf = (): number =>
      explainLedger(state, playerId).find((voice) => voice.key === 'science')!.total;

    const held = deckOf();
    const raised = totalOf();
    const gain = gainOf(state, town, 'science');
    expect(gain).toBeGreaterThan(0);
    // The card is the only thing multiplying this town's science, so the whole
    // of the gain is its own.
    const weights = percentWeights(state, town, explainCity(state, town), 'science');
    expect(weights).toContainEqual({ into: 'deck', percent: 25 });
    expect(weights.filter((weight) => weight.percent > 0)).toHaveLength(1);

    // Whose gain it is, before any rounding: the whole of it, and nobody
    // else's. The rounding to whole slices is `shareOut`'s and pinned there.
    const shares = shareGain(gain, weights);
    expect(shares.deck).toBeCloseTo(gain, 9);
    for (const cls of LEDGER_CLASSES) {
      if (cls !== 'deck') expect(shares[cls], cls).toBe(0);
    }

    sc.slots = sc.slots.filter((entry) => entry?.card !== 'travellersLetters');
    bumpRevision(state);
    expect(gainOf(state, town, 'science')).toBe(0);
    // Taking the card out costs the empire the gain, and the deck's slice falls
    // with it — under the old reading it did not move at all.
    expect(raised - totalOf()).toBeCloseTo(gain, 9);
    expect(held - deckOf()).toBeGreaterThan(0);
  });

  it('leaves a building’s own percentage in the buildings’ bar', () => {
    const { state, playerId } = bench();
    const town = state.cities.find((city) => city.ownerId === playerId)!;
    const wasGain = gainOf(state, town, 'science');
    // A Forum: a tenth more science in the town that holds one, written on the
    // building's own row and reaching the percent list as a **card** — which is
    // why no arm of `classifyPercent` has to know a Forum from an Order.
    town.buildings.push('forum');
    bumpRevision(state);
    const weights = percentWeights(state, town, explainCity(state, town), 'science');
    expect(weights).toContainEqual({ into: 'buildings', percent: 10 });
    const gain = gainOf(state, town, 'science');
    expect(gain).toBeGreaterThan(wasGain);
    // The two percentages split the rise between them, ten parts to
    // twenty-five, and the stones' ten stay the stones'.
    const shares = shareGain(gain, weights);
    expect(shares.buildings).toBeGreaterThan(0);
    expect(shares.deck / shares.buildings).toBeCloseTo(2.5, 9);
    expect(shares.buildings + shares.deck).toBeCloseTo(gain, 9);
  });

  it('leaves the empire’s own thumb — a meter, the arrears — in “other”', () => {
    // Arrears is the one percentage a test can force from outside: a treasury
    // under water costs the empire a fifth of its science, at the empire
    // stage, and the loss belongs to nobody a player could have built. Since
    // the ruling of 2026-11-23 that fifth alone no longer outweighs the deck's
    // quarter, so the town is also grown until happiness reaches −10, where the
    // meter's slope takes another fifth (ten points at 2%, the ruling of
    // 2026-11-25).
    const { state, playerId } = bench();
    const town = state.cities.find((city) => city.ownerId === playerId)!;
    const player = playerById(state, playerId)!;
    while (happinessOf(state, playerId) > -10) {
      town.population += 1;
      bumpRevision(state);
    }
    const solvent = explainLedger(state, playerId).find((voice) => voice.key === 'science')!;
    player.gold = -40;
    bumpRevision(state);
    const owing = explainLedger(state, playerId).find((voice) => voice.key === 'science')!;
    const weights = percentWeights(state, town, explainCity(state, town), 'science');
    expect(weights).toContainEqual({ into: 'other', percent: RULES.upkeep.debtPercent });
    expect(weights).toContainEqual({ into: 'other', percent: deficitPercent('happiness', happinessOf(state, playerId)) });
    // The empire makes less science than it did, and the town now banks less
    // than its own flats — a **negative** gain, which the same-sign rule hands
    // whole to the lines that took it. The deck's +25% earns none of a loss.
    expect(owing.total).toBeLessThan(solvent.total);
    const gain = gainOf(state, town, 'science');
    expect(gain).toBeLessThan(0);
    const shares = shareGain(gain, weights);
    expect(shares.other).toBeCloseTo(gain, 9);
    expect(shares.deck).toBe(0);
    let parts = 0;
    for (const cls of LEDGER_CLASSES) parts += owing.byClass[cls];
    expect(parts).toBe(owing.total);
  });

  it('shares the hammers behind a build to the stones that put them there', () => {
    // Production's city stage carries `productionModifiers` as well as the
    // percent list (`foldCityStages`), so a barracks town building a unit has a
    // gain no percentage on the yield can explain. Left out of the weights, the
    // whole of it would fall to "other".
    const { state, playerId } = bench();
    const town = state.cities.find((city) => city.ownerId === playerId)!;
    town.buildings.push('barracks');
    bumpRevision(state);
    town.queue = [{ kind: 'unit', id: 'warrior' }];
    const weights = percentWeights(state, town, explainCity(state, town), 'production');
    expect(weights).toContainEqual({ into: 'buildings', percent: 25 });
    const gain = gainOf(state, town, 'production');
    expect(gain).toBeGreaterThan(0);
    expect(shareGain(gain, weights).buildings).toBeGreaterThan(0);
    // And nothing but production carries them: the hammers behind a build are a
    // fact about the pair (town, item), never about the town's science.
    expect(percentWeights(state, town, explainCity(state, town), 'science')).not.toContainEqual({
      into: 'buildings',
      percent: 25,
    });
    const hammers = explainLedger(state, playerId).find((voice) => voice.key === 'production')!;
    let parts = 0;
    for (const cls of LEDGER_CLASSES) parts += hammers.byClass[cls];
    expect(parts).toBe(hammers.total);
  });
});

// --- band 1: a card's line on the ground ------------------------------------

describe('a card that pays on the ground', () => {
  it('is the deck’s, not the land’s — and a belief’s is religion’s', () => {
    // The user's follow-up, and the half of the ruling the percentages do not
    // reach: the later Order pools pay through `tileYield`, which lands in the
    // hex's own breakdown, and every worked hex used to be filed whole under
    // "the land".
    const { state, city, playerId } = tileCardBench();
    const flats = flatsByClass(readCity(state, city).lines);
    // Two hills at +2🌾 each, from an Order the seat has slotted.
    expect(flats.deck.food).toBe(4);
    // And a desert at +1☥, from the pantheon.
    expect(flats.religion.faith).toBe(1);
    // The land keeps the ground itself, and keeps it whole: the hills' own
    // hammers are still the land's.
    expect(flats.tiles.production).toBeGreaterThan(0);
    expect(flats.tiles.food).toBeGreaterThan(0);

    // Unslot the Order and the food moves back to nobody — the hex pays it no
    // longer, so the deck's slice falls and the land's does not rise.
    const wasLand = flats.tiles.food;
    const sc = playerById(state, playerId)!.statecraft;
    sc.slots = sc.slots.filter((entry) => entry?.card !== 'thePathfindersCompany');
    bumpRevision(state);
    const after = flatsByClass(readCity(state, city).lines);
    expect(after.deck.food).toBe(0);
    expect(after.tiles.food).toBe(wasLand);
  });

  it('still mirrors `explainCity`’s flats exactly, hex by hex', () => {
    // The split must not lose or invent a point: the fold of the eight classes
    // is still the town's own flats, which is the guard the whole mirror rests
    // on and the one a subtraction could quietly break.
    const { state, city } = tileCardBench();
    const flats = foldLedgerBag(flatsByClass(readCity(state, city).lines));
    const quote = explainCity(state, city);
    for (const key of ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const) {
      expect(flats[key], key).toBe(quote.flats[key]);
    }
  });

  it('reaches the aggregate the ceremony counts up', () => {
    const { state, playerId } = tileCardBench();
    const food = explainLedger(state, playerId).find((voice) => voice.key === 'food')!;
    expect(food.byClass.deck).toBeGreaterThan(0);
    let parts = 0;
    for (const cls of LEDGER_CLASSES) parts += food.byClass[cls];
    expect(parts).toBe(food.total);
  });
});

// --- the register -----------------------------------------------------------

/**
 * **Every class of card, and where its slice lands.**
 *
 * The classification is by id and never by label (see the module docblock), so
 * this is a walk over the id tables themselves rather than over a run: a row
 * added to `data/statecraft.json` is classified the day it is added, and a
 * *class* added to `CardId` is a compile-time change that this list will not
 * cover — which is exactly the moment somebody has to decide which bar it
 * belongs in.
 */
/**
 * The ids two tables share, and which bar each resolves to.
 *
 * `CardId`'s docblock says the ten id spaces are disjoint and for four rows they
 * are not: three Doctrines carry the same name as a bead, and one building does
 * (`data/statecraft.json`, `data/beads.json`, `data/buildings.json`). Nothing
 * downstream can tell a breakdown line carrying one of them apart, so what
 * matters is that this file resolves it **the way `anyCardDef` already does** —
 * same arms, same order — or a figure would land in one bar with its name in
 * another. Held as a list so that the day the data is disentangled, this is the
 * test that points at it.
 */
const SHARED_IDS: readonly [string, LedgerClass][] = [
  // Doctrine vs bead endeavour, and Doctrine vs bead quest: the deck is asked
  // first in both files, so the deck wins.
  // Building vs bead grant: the bead arm is asked before the building arm in
  // both files, so the bead wins, and a bead is "other". The one such id, The
  // Turning Heavens, left both tables in the age IV build of 2026-11-27, so
  // no id is shared today.
];

const notShared = (id: string): boolean => !SHARED_IDS.some(([shared]) => shared === id);

const CARD_CLASSES: readonly [string, readonly string[], LedgerClass][] = [
  ['governments', GOVERNMENT_IDS, 'deck'],
  ['doctrines', DOCTRINE_IDS, 'deck'],
  ['orders', ORDER_IDS, 'deck'],
  ['beliefs', ALL_BELIEF_IDS, 'religion'],
  ['rites', RITE_IDS, 'religion'],
  ['consecrations', CONSECRATION_IDS, 'religion'],
  ['great people', GREAT_PERSON_IDS, 'people'],
  ['technologies', TECH_IDS, 'other'],
  ['bead grants', BEAD_GRANT_IDS.filter(notShared), 'other'],
  ['projects', PROJECT_IDS, 'other'],
];

/**
 * The classes that land in **"other"** on purpose, written down rather than
 * discovered: a technology's card effects, a bead's cap, and a city project's
 * ten-turn effect (2026-12-20). None is a source a player goes looking for on
 * this sheet: a technology is not a thing you built, a bead is not a thing you
 * own, and a project's effect runs out. A bar of its own for them would be
 * empty in most games.
 */
const DELIBERATE_OTHERS: readonly string[] = ['technologies', 'beads', 'projects'];

describe('the source register', () => {
  it('classifies every card in every table, and never by its spelling', () => {
    for (const [what, ids, expected] of CARD_CLASSES) {
      for (const id of ids) {
        expect(classifyCard(id as CardId), `${what} · ${id}`).toBe(expected);
      }
    }
  });

  it('resolves the ids two tables share exactly as `anyCardDef` does', () => {
    // Three tables, as plain strings — the point is which *names* two of them
    // both use, and a typed id would refuse to be compared across spaces that
    // are supposed to be disjoint.
    const tables: readonly string[][] = [
      [
        ...BEAD_GRANT_IDS,
      ],
      [...GOVERNMENT_IDS, ...DOCTRINE_IDS, ...ORDER_IDS],
      [...BUILDING_IDS],
    ];
    // The list is closed: a fifth collision is a data change nobody meant to
    // make, and it should be read here before it is read as a wrong slice.
    const everything = tables.flat();
    const collisions = [...new Set(everything)].filter(
      (id) => tables.filter((table) => table.includes(id)).length > 1,
    );
    expect(collisions.sort()).toEqual(SHARED_IDS.map(([id]) => id).sort());
    for (const [id, expected] of SHARED_IDS) {
      expect(classifyCard(id as CardId), id).toBe(expected);
    }
  });

  it('splits the stones: a wonder is its own bar, an ordinary building is not', () => {
    for (const id of BUILDING_IDS.filter(notShared)) {
      expect(classifyCard(id as CardId), id).toBe(isWonder(id) ? 'wonders' : 'buildings');
    }
  });

  it('names the classes that fall to “other” deliberately', () => {
    // The list is the point of the test: an "other" nobody wrote down is a slice
    // that grows as the game does and tells nobody.
    expect(DELIBERATE_OTHERS).toEqual(['technologies', 'beads', 'projects']);
    for (const [what, , expected] of CARD_CLASSES) {
      if (expected !== 'other') continue;
      expect(DELIBERATE_OTHERS.some((name) => what.startsWith(name.slice(0, 4)))).toBe(true);
    }
  });

  it('gives every empire-gold line the simulation emits a bar of its own', () => {
    // `TradeGoldLine` offers no handle but its label, so the map is keyed on the
    // head of it — everything before the ` · count` tail, exactly as
    // `empireGoldDetail` in `topBar.ts` keys its hover detail. The heads are read
    // out of `empireGold.ts` itself so a rename there fails here rather than
    // silently moving a bill into "the land".
    const emitted = new Set<string>();
    for (const match of source('empireGold.ts').matchAll(/source: `([^`·]+?)(?: ·|`)/g)) {
      emitted.add(match[1]!.trim());
    }
    expect(emitted.size).toBeGreaterThan(0);
    for (const head of emitted) {
      expect(Object.keys(EMPIRE_GOLD_CLASS), head).toContain(head);
    }
    // And the fallback is the land, because the one line with no fixed head is a
    // luxury's share of the connection gold.
    expect(classifyEmpireGold('Spices · city connections')).toBe('tiles');
    expect(classifyEmpireGold('Unit maintenance · 7 units')).toBe('other');
  });

  /**
   * **The empire's own lines, filed by where they came from** (batch H19). The
   * empire stage is a line of that list now, and it lands in `other` — which is
   * the town half's own answer: `classifyPercent` files a meter tier and the
   * arrears there, so sharing the empire's gain over those weights would hand
   * the whole of it to `other` in any case.
   */
  it('files each empire-scale line by its origin, the stage into “other”', () => {
    const { state, playerId } = bench();
    const lines = explainEmpireLines(state, playerId);
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      const into = classifyEmpireLine(line);
      if (line.origin === 'resource') expect(into).toBe('tiles');
      if (line.origin === 'route') expect(into).toBe('trade');
      if (line.origin === 'gold') expect(into).toBe(classifyEmpireGold(line.source));
      if (line.origin === 'stage') expect(into).toBe('other');
    }
    // A stage line with a card's markers on it would be a line crediting a
    // meter to a card: the reconciliation carries neither.
    for (const line of lines) {
      if (line.origin !== 'stage') continue;
      expect(line.card).toBeUndefined();
      expect(line.resource).toBeUndefined();
    }
  });

  it('emits every percentage from one function, and every one names its card', () => {
    // **The register that keeps the ruling true.** A percentage line that could
    // not name its card was the whole of the bug: it could only be credited to
    // whoever had put the base flats under it. So there is one emitter, and a
    // second one — a new function handing back the same shape — fails here
    // rather than fails quietly on the sheet.
    const sc = source('statecraft/evaluator.ts');
    expect(sc.split('): CardPercentLine[] {')).toHaveLength(2);
    const body = region(sc, 'export function explainCardPercentYields', 'export interface SurplusMover');
    const pushes = [...body.matchAll(/list\.push\((?:targeted\.record\(effect,\s*)?(\{[\s\S]*?\})\){1,2};/g)];
    // The direct percentage, the counted percentage, and the type amplifier
    // each provide a card. The targeted amplifier adds a separate line.
    expect(pushes).toHaveLength(3);
    for (const [, line] of pushes) expect(line).toMatch(/\{\s*card(?:,|:\s*raise\.card,)/);
    expect(body.match(/list\.push\(/g)).toHaveLength(4);
    expect(body).toContain('list.push(...targeted.rises)');
    const targeted = region(sc, 'function targetedYieldRises', 'function yieldAmplifierShare');
    expect(targeted).toMatch(/rises\.push\(\{\s*\.\.\.extra,\s*card:\s*row\.card,\s*source:/);
    // The hammers behind a build travel the same seam, in one emitter of their
    // own — and `CardProductionLine.card` is required, so a push that dropped
    // it would not compile.
    expect(sc.split('): CardProductionLine[] {')).toHaveLength(2);
  });

  it('builds every tile line with its card, in the three places one is built', () => {
    // A card's line on the ground is the other half of the ruling: seven
    // producers, but only three literals — `tileLinesFrom`, which every
    // producer but two funnels through, the amplifier's own helping, and the
    // rise a tier-26 government gives a seated card's line (batch G1). Each
    // literal is read to the brace that closes it, at its own indent. A copy
    // made on one line (`{ ...line }`) is not a literal of its own.
    const sc = source('statecraft/evaluator.ts');
    const built: string[] = [];
    for (const match of sc.matchAll(/\n( *)const \w+: CardTileLine = \{\n/g)) {
      const close = sc.indexOf(`\n${match[1]}};`, match.index! + 1);
      expect(close, match[0]).toBeGreaterThan(match.index!);
      built.push(sc.slice(match.index!, close));
    }
    expect(built).toHaveLength(3);
    for (const literal of built) expect(literal).toContain('card');
    const funnel = region(sc, 'function tileLinesFrom', 'export interface CardPercentLine');
    expect(funnel).toContain('const { source, card, effect } of found');
    expect(funnel).toMatch(/const line: CardTileLine = \{\n\s*source,\n\s*card,/);
  });

  it('hands the card on at every seam between the evaluator and this sheet', () => {
    // Three propagations in the yields layer, and each is a place the id was
    // being dropped on the floor before 2026-09-07. A dropped id is not an
    // error — it is a slice landing in "the land" and nobody hearing about it.
    // Two of them are the town's file since batch E3b, the third the hex's.
    const ct = source('yields/town.ts');
    expect(region(ct, 'export function cityYieldPercents', 'export function foldCityStages')).toContain(
      'card: line.card',
    );
    expect(region(ct, 'export function productionModifiers', 'export function modifierPercent')).toContain(
      'card: line.card',
    );
    // And the hex's own breakdown: the card lines, and the three percentage
    // shares at the foot (the whole-hex share since Dominion batch D8), which
    // carry a card only when they have exactly one.
    const tile = region(source('yields/hex.ts'), 'const sourceIndex = new Map<string, number>()', 'export function foldTileLines');
    expect(tile).toContain('card: line.card');
    expect(tile.split('card: soleCard(')).toHaveLength(4);
  });

  it('gives every heading and cost a plain name, with no identifier or number in it', () => {
    expect(Object.keys(LEDGER_LINE_NAME).sort()).toEqual([...LEDGER_HEADINGS, ...LEDGER_COSTS].sort());
    for (const [key, name] of Object.entries(LEDGER_LINE_NAME)) {
      // Sentence case and plain letters: "The land", "Great people", "Road upkeep".
      expect(name, key).toMatch(/^[A-Z][a-z]*( [a-z]+)*$/);
    }
    // The user, 2026-11-27, "happiness yes" and "the ledger: two rows": what each
    // meter does to a yield has a row of its own, and the leftovers are "Other".
    expect(LEDGER_LINE_NAME.happiness).toBe('Happiness');
    expect(LEDGER_LINE_NAME.authority).toBe('Authority');
    expect(LEDGER_LINE_NAME.other).toBe('Other');
    expect(Object.values(LEDGER_LINE_NAME)).not.toContain('Technologies');
    expect(LEDGER_LINE_NAME.government).toBe('Government');
    expect(LEDGER_TOTAL_NAME).toEqual({ income: 'Comes in', net: 'Each turn' });
    for (const words of [LEDGER_CARD_HINT, ...Object.values(LEDGER_TOTAL_NAME)]) {
      expect(words).not.toMatch(/\d/);
      expect(words).not.toContain('—');
    }
  });
});

// --- the arithmetic ---------------------------------------------------------

describe('sharing a multiplied total back out', () => {
  it('always hands out exactly the total, however the rounding falls', () => {
    for (const total of [0, 1, 7, 96, -12, 1001]) {
      for (const weights of [[1, 1, 1], [3, 0, 1], [7, 11, 13, 17], [1]]) {
        const shares = shareOut(total, weights);
        expect(shares.reduce((sum, part) => sum + part, 0), `${total} over ${weights}`).toBe(total);
      }
    }
  });

  it('hands a weightless basket’s figure to the last slot', () => {
    // Which callers make `other` — a number with no earner is what that class is
    // for, and dropping it would make the parts stop summing to the total.
    expect(shareOut(5, [0, 0, 0])).toEqual([0, 0, 5]);
    expect(shareOut(0, [])).toEqual([]);
  });

  it('keeps a share roughly proportional to what earned it', () => {
    expect(shareOut(100, [1, 3])).toEqual([25, 75]);
  });
});

// --- the twelve headings and three costs (the simple Ledger, 2026-11-27) -----

const VOICES = ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const;

/** One line's six voices, by its key. */
function lineOf(lines: readonly LedgerSheetLine[], key: LedgerSheetKey): CityYields {
  const found = lines.find((line) => line.line === key);
  expect(found, key).toBeDefined();
  return found!.paid;
}

/** The benches every fold case is run on: a town, a caravan abroad, cards on the ground. */
function benches(): [string, { state: GameState; playerId: number }][] {
  return [
    ['town', bench()],
    ['caravan abroad', foreignRouteBench()],
    ['cards on the ground', tileCardBench()],
  ];
}

describe('the twelve headings and three costs', () => {
  it('prints fifteen lines, always, in the order the screen prints them', () => {
    expect([...LEDGER_HEADINGS]).toEqual([
      'land',
      'resources',
      'buildings',
      'wonders',
      'government',
      'orders',
      'religion',
      'people',
      'trade',
      'happiness',
      'authority',
      'other',
    ]);
    expect([...LEDGER_COSTS]).toEqual(['buildingUpkeep', 'unitUpkeep', 'roadUpkeep']);
    const { state, playerId } = bench();
    const lines = explainLedgerSheet(state, playerId);
    expect(lines.map((line) => line.line)).toEqual([...LEDGER_HEADINGS, ...LEDGER_COSTS]);
    expect(lines.filter((line) => line.cost).map((line) => line.line)).toEqual([...LEDGER_COSTS]);
  });

  it('adds up, voice by voice, to the figure the top bar prints, on every bench', () => {
    // The whole bargain of the screen: the list is `readEmpire`'s summands, so
    // the figure at its foot is the chip the player pressed to open it.
    for (const [name, { state, playerId }] of benches()) {
      const fold = foldLedgerSheet(explainLedgerSheet(state, playerId));
      const headline = readEmpire(state, playerId).totals;
      for (const key of VOICES) expect(fold[key], `${name} ${key}`).toBeCloseTo(headline[key], 9);
    }
  });

  it('keeps the rounding remainder even when no source paid Other for that yield', () => {
    const { state } = game();
    found(state, 0);
    const sc = playerById(state, 0)!.statecraft;
    sc.orders.push('theBookOfSettlements');
    sc.slots[0] = { card: 'theBookOfSettlements', sealedUntil: state.turn };
    bumpRevision(state);
    const gold = readEmpire(state, 0).totals.gold;
    expect(Number.isInteger(gold)).toBe(false);
    const lines = explainLedgerSheet(state, 0);
    expect(foldLedgerSheet(lines).gold).toBeCloseTo(gold, 9);
  });

  it('splits only the land and the deck, and takes each cost out of its own class', () => {
    for (const [name, { state, playerId }] of benches()) {
      const lines = explainLedgerSheet(state, playerId);
      const at = (key: LedgerSheetKey): CityYields => lineOf(lines, key);
      for (const voice of explainLedger(state, playerId)) {
        const key = voice.key;
        const byClass = voice.byClass;
        const where = `${name} ${key}`;
        expect(at('land')[key] + at('resources')[key], where).toBeCloseTo(byClass.tiles, 9);
        expect(at('government')[key] + at('orders')[key], where).toBeCloseTo(byClass.deck, 9);
        expect(at('buildings')[key] + at('buildingUpkeep')[key], where).toBeCloseTo(byClass.buildings, 9);
        expect(at('trade')[key] + at('roadUpkeep')[key], where).toBeCloseTo(byClass.trade, 9);
        expect(at('happiness')[key] + at('authority')[key] + at('other')[key] + at('unitUpkeep')[key], where).toBeCloseTo(
          byClass.other,
          9,
        );
        expect(at('wonders')[key], where).toBeCloseTo(byClass.wonders, 9);
        expect(at('religion')[key], where).toBeCloseTo(byClass.religion, 9);
        expect(at('people')[key], where).toBeCloseTo(byClass.people, 9);
      }
    }
  });

  it('prints each cost as the treasury line it is, in gold alone', () => {
    const { state, playerId } = foreignRouteBench();
    const lines = explainLedgerSheet(state, playerId);
    const gold = explainEmpireGold(state, playerId);
    for (const cost of LEDGER_COSTS) {
      const heads = Object.keys(EMPIRE_GOLD_COST).filter((head) => EMPIRE_GOLD_COST[head] === cost);
      expect(heads, cost).toHaveLength(1);
      const want = gold
        .filter((line) => line.source.split(' · ')[0] === heads[0])
        .reduce((sum, line) => sum + line.gold, 0);
      expect(lineOf(lines, cost).gold, cost).toBeCloseTo(want, 9);
      for (const key of VOICES) if (key !== 'gold') expect(lineOf(lines, cost)[key], `${cost} ${key}`).toBe(0);
    }
    // The bench pays for its market and library, so the case is not empty.
    expect(lineOf(lines, 'buildingUpkeep').gold).toBeLessThan(0);
  });

  it('takes the costs out of the classes the treasury files them under, by the label the treasury writes', () => {
    expect(Object.keys(EMPIRE_GOLD_COST).sort()).toEqual(['Building maintenance', 'Road maintenance', 'Unit maintenance']);
    expect(EMPIRE_GOLD_CLASS['Building maintenance']).toBe('buildings');
    expect(EMPIRE_GOLD_CLASS['Unit maintenance']).toBe('other');
    expect(EMPIRE_GOLD_CLASS['Road maintenance']).toBe('trade');
    // Every head is one `explainEmpireGold` writes, read out of its own source,
    // so a renamed bill fails here rather than moving back into a heading.
    const treasury = source('empireGold.ts');
    for (const head of Object.keys(EMPIRE_GOLD_COST)) expect(treasury, head).toContain(`\`${head} · `);
  });

  it('gives a government card and a Doctrine to the government, and every other card to the Orders', () => {
    const { state, playerId } = bench();
    const lines = explainLedgerSheet(state, playerId);
    const government = { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
    const orders = { ...government };
    for (const line of explainDeckLedger(state, playerId)) {
      const into = isGovernmentId(line.card) || isDoctrineId(line.card) ? government : orders;
      for (const key of VOICES) into[key] += line.paid[key];
    }
    for (const key of VOICES) {
      expect(lineOf(lines, 'government')[key], key).toBeCloseTo(government[key], 9);
      expect(lineOf(lines, 'orders')[key], key).toBeCloseTo(orders[key], 9);
    }
    // The bench's Order pays a coin in its town, so the Orders' line is not empty.
    expect(lineOf(lines, 'orders').gold).toBeGreaterThan(0);
  });

  it('gives a line that names a resource to the resources, and keeps the rest of the land the land’s', () => {
    // A town founded on gems: the seat holds the seam, and the gems' empire
    // signature pays the treasury.
    const state = bareState(16, 9);
    state.wars = [];
    at(state, 4, 4).resource = 'gems';
    const city = foundCityAt(state, 0, at(state, 4, 4));
    city.population = 3;
    bumpRevision(state);
    const signature = explainEmpireLines(state, 0).filter((line) => line.origin === 'resource');
    expect(signature.length, 'the seam pays the empire').toBeGreaterThan(0);
    const named = signature.reduce((sum, line) => sum + line.gold, 0);
    const lines = explainLedgerSheet(state, 0);
    expect(lineOf(lines, 'resources').gold).toBeGreaterThanOrEqual(named);
    expect(lineOf(lines, 'resources').gold).toBeGreaterThan(0);
    // Take the seam away and the resources' line is empty in every voice,
    // while the land still pays: nothing moved into it but the ground.
    at(state, 4, 4).resource = undefined;
    bumpRevision(state);
    const after = explainLedgerSheet(state, 0);
    for (const key of VOICES) expect(lineOf(after, 'resources')[key], key).toBe(0);
    expect(lineOf(after, 'land').food).toBeGreaterThan(0);
  });
});

describe('the meters’ rows', () => {
  it('holds what a happiness deficit takes from a town, and leaves a citizen’s science in Other', () => {
    // Thirty citizens ask for more contentment than the town supplies, so the
    // happiness deficit takes a share of its science.
    const { state, playerId } = bench();
    const town = state.cities.find((city) => city.ownerId === playerId)!;
    town.population = 30;
    bumpRevision(state);
    const deficit = readCity(state, town).percents.filter(
      (line) => line.meter === 'happiness' && line.yield === 'science' && line.percent < 0,
    );
    expect(deficit.length, 'the bench is under water').toBeGreaterThan(0);
    const lines = explainLedgerSheet(state, playerId);
    expect(lineOf(lines, 'happiness').science).toBeLessThan(0);
    // No authority percentage stands on science here, so its row is empty there.
    expect(lineOf(lines, 'authority').science).toBe(0);
    // What a town makes by being a town is no meter's.
    expect(lineOf(lines, 'other').science).toBeGreaterThan(0);
  });

  it('takes the happiness tier’s share of the empire stage', () => {
    // The empire-stage bench of "the reading": a single-citizen capital over the
    // first contentment tier, with an Order paying the realm three beakers. The
    // tier is the only percentage at the empire's scale, so the whole stage line
    // is happiness's.
    const held = orderDef('theMineralTrade').effects;
    try {
      (orderDef('theMineralTrade') as { effects: CardEffect[] }).effects = [{ kind: 'pays', where: 'empire', science: 3 }];
      const g = game();
      found(g.state, 0);
      const sc = playerById(g.state, 0)!.statecraft;
      sc.orders.push('theMineralTrade');
      sc.slots[0] = { card: 'theMineralTrade', sealedUntil: g.state.turn };
      bumpRevision(g.state);
      const stage = explainEmpireLines(g.state, 0).filter((line) => line.origin === 'stage');
      const staged = stage.reduce((sum, line) => sum + line.science, 0);
      expect(staged, 'the tier is standing').toBeGreaterThan(0);
      const lines = explainLedgerSheet(g.state, 0);
      expect(lineOf(lines, 'happiness').science).toBeGreaterThanOrEqual(staged - 1e-9);
      const fold = foldLedgerSheet(lines);
      const headline = readEmpire(g.state, 0).totals;
      for (const key of VOICES) expect(fold[key], key).toBeCloseTo(headline[key], 9);
    } finally {
      (orderDef('theMineralTrade') as { effects: CardEffect[] }).effects = held as CardEffect[];
    }
  });

  it('files a technology’s own card effects under Other', () => {
    // A technology's card line is the `other` class (`classifyCard`) and names
    // no meter, so the split leaves it in Other.
    expect(classifyCard(TECH_IDS[0] as CardId)).toBe('other');
    expect(region(source('ledgerFold.ts'), 'function meterOrOther(', 'function splitStageLine(')).toContain(
      "return line.meter ?? 'other';",
    );
  });
});

// --- the printed column -----------------------------------------------------

describe('the printed column', () => {
  it('rounds the parts so they add up to the printed whole', () => {
    expect(wholeParts([1.4, 1.4, 1.4], 4)).toEqual([2, 1, 1]);
    // A tie goes to the first part.
    expect(wholeParts([2.6, 2.6], 5)).toEqual([2, 3]);
    expect(wholeParts([-0.4, 3.2], 3)).toEqual([0, 3]);
    // A part that is exactly nothing never takes a unit: a heading that pays
    // nothing stays blank.
    expect(wholeParts([0, 0.4, 0.4], 1)).toEqual([0, 1, 0]);
    for (const parts of [[0.5, 0.5, 0.5, 0.5], [10.3, -2.6, 0.2, 7.7], [99.49, 0.49, 0.02]]) {
      const whole = roundYield(parts.reduce((sum, part) => sum + part, 0));
      const shown = wholeParts(parts, whole);
      expect(shown.reduce((sum, part) => sum + part, 0), String(parts)).toBe(whole);
      shown.forEach((part, at) => expect(Math.abs(part - parts[at]!), String(parts)).toBeLessThan(1.5));
    }
  });

  it('prints each yield’s headings to add up to “Comes in”, and the costs to “Each turn”', () => {
    for (const [name, { state, playerId }] of benches()) {
      const lines = explainLedgerSheet(state, playerId);
      const headline = readEmpire(state, playerId).totals;
      for (const voice of LEDGER_VOICES) {
        const view = ledgerViewOf(lines, voice);
        const where = `${name} ${voice}`;
        expect(view.headings.map((row) => row.key), where).toEqual([...LEDGER_HEADINGS]);
        expect(view.income, where).toBe(roundYield(foldLedgerIncome(lines)[voice]));
        expect(view.net, where).toBe(roundYield(headline[voice]));
        expect(view.headings.reduce((sum, row) => sum + row.amount, 0), where).toBe(view.income);
        if (voice === UPKEEP_VOICE) {
          expect(view.costs.map((row) => row.key), where).toEqual([...LEDGER_COSTS]);
          expect(view.income + view.costs.reduce((sum, row) => sum + row.amount, 0), where).toBe(view.net);
        } else {
          expect(view.costs, where).toEqual([]);
          expect(view.net, where).toBe(view.income);
        }
        for (const row of [...view.headings, ...view.costs]) expect(row.name).toBe(LEDGER_LINE_NAME[row.key]);
      }
    }
  });

  it('prints a figure whole, with every digit and a true minus', () => {
    expect(ledgerFigure(1545)).toBe('1,545');
    expect(ledgerFigure(-262)).toBe('−262');
    expect(ledgerFigure(0.4)).toBe('0');
    expect(ledgerFigure(-0.4)).toBe('0');
    expect(signedLedgerFigure(92)).toBe('+92');
    expect(signedLedgerFigure(3131)).toBe('+3,131');
    expect(signedLedgerFigure(-4)).toBe('−4');
    expect(signedLedgerFigure(0)).toBe('0');
  });
});

// --- the screen -------------------------------------------------------------

/** One rule's body in a stylesheet, by its exact selector, alone and not in a list of selectors. */
function cssRule(css: string, selector: string): string {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let at = text.indexOf(`\n${selector} {`);
  while (at > 0 && text.slice(0, at).trimEnd().endsWith(',')) at = text.indexOf(`\n${selector} {`, at + 1);
  expect(at, selector).toBeGreaterThan(-1);
  return text.slice(at, text.indexOf('\n}', at));
}

describe('the screen', () => {
  const screen = source('ledgerScreen.ts');
  const css = raw('ledgerScreen.css');

  it('draws six tabs and one list, and nothing else', () => {
    const draw = region(screen, 'function draw(): void {', 'function onKey(');
    expect(draw).toContain('body.replaceChildren(drawTabs(), drawPanel(ledgerView(state, playerId, voice)));');
    const tabs = region(screen, 'function drawTabs(', 'function drawPanel(');
    expect(tabs).toContain('for (const key of LEDGER_VOICES)');
    expect(tabs).toContain("tabs.setAttribute('role', 'tablist');");
    expect(tabs).toContain("tab.setAttribute('role', 'tab');");
    expect(tabs).toContain("tab.setAttribute('aria-selected', String(open));");
    expect(tabs).toContain('tab.addEventListener(\'click\', () => choose(key));');
    const panel = region(screen, 'function drawPanel(', 'function draw(): void {');
    expect(panel).toContain("panel.setAttribute('role', 'tabpanel');");
    expect(panel).toContain('panel.append(device, ledgerTableNode(view));');
    // The user's ruling: far less information. No graph, no curve kept between
    // turns, no lifetime tally, no door to a town, no note.
    for (const gone of ['svg', 'spark', 'curve', 'history', 'yieldTallies', 'cityDisplayName', 'openCity', 'ldg-note', 'sharePercent']) {
      expect(screen, gone).not.toContain(gone);
    }
  });

  it('prints every row from the view, and each total from the simulation’s fold', () => {
    const table = region(screen, 'export function ledgerTableNode(', 'export function createLedgerScreen(');
    expect(table).toContain('for (const row of view.headings)');
    expect(table).toContain('if (view.costs.length > 0) {');
    expect(table).toContain('ledgerFigure(view.income)');
    expect(table).toContain('signedLedgerFigure(view.net)');
    const view = region(screen, 'export function ledgerViewOf(', 'export function ledgerView(');
    expect(view).toContain('roundYield(foldLedgerIncome(lines)[voice])');
    expect(view).toContain('roundYield(foldLedgerSheet(lines)[voice])');
    expect(view).toContain('voice === UPKEEP_VOICE');
    // A heading that pays nothing keeps its place, dimmed and blank.
    const row = region(screen, 'function rowNode(', 'function totalNode(');
    expect(row).toContain("empty ? `${className} is-empty` : className");
    expect(row).toContain("empty ? '' : ledgerFigure(row.amount)");
  });

  it('sits on the dark ground with the research screen’s head and gilt rules, and no paper', () => {
    expect(cssRule(css, '#ledger-overlay')).toContain('background: var(--lampblack);');
    const sheet = cssRule(css, '#ledger-overlay .ledger-sheet');
    expect(sheet).toContain('background: radial-gradient(');
    expect(sheet).not.toContain('parchment');
    expect(sheet).toContain('inset 0 0 0 5px var(--ldg-gilt)');
    // The head is ruled as the research screen's: the same gilt at the same weight.
    expect(cssRule(raw('style.css'), '.tech-head')).toContain('border-bottom: 1.5px solid rgba(200, 144, 31, 0.35);');
    expect(cssRule(css, '#ledger-overlay .statecraft-head')).toContain('border-bottom: 1.5px solid var(--ldg-gilt-faint);');
    expect(sheet).toContain('--ldg-gilt-faint: rgba(200, 144, 31, 0.35);');
    expect(cssRule(css, '#ledger-overlay .statecraft-title::first-letter')).toContain('color: var(--rubric-lit);');
    // The research screen's faint large device: the open yield's mark behind the list.
    expect(cssRule(css, '.ldg-device')).toContain('opacity: 0.07;');
    expect(screen).toContain('device.append(yieldMarkNode(view.voice));');
    // The old paper is gone from the shared stylesheet.
    expect(raw('style.css')).not.toContain('.ldg-');
    expect(raw('style.css')).not.toContain('--ldg-');
  });

  it('draws no coloured bar down a row or a tab, or across a panel’s top', () => {
    const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
    // No border anywhere on this screen is painted in a yield's ink; the open
    // tab's rule is gilt.
    expect(text).not.toMatch(/border[\w-]*:[^;]*var\(--(ldg-ink|y-)/);
    expect(text).not.toMatch(/border-(left|right):/);
    expect(cssRule(css, '.ldg-tab.is-open')).toContain('border-bottom-color: var(--gilt);');
    expect(text).not.toMatch(/box-shadow:[^;]*var\(--(ldg-ink|y-)/);
  });

  it('sets its figures in tabular mono, and every size on the type scale', () => {
    const figure = cssRule(css, '.ldg-table .ldg-figure');
    expect(figure).toContain('font-family: var(--face-num);');
    expect(figure).toContain('tabular-nums');
    expect(cssRule(css, '.ldg-table')).toContain('font-size: var(--scale-3);');
    // Every size names a step or a role, so the list steps up with the rest of
    // the game at 1600 px wide.
    const sizes = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/font-size:\s*([^;]+);/g)].map((match) => match[1]!.trim());
    expect(sizes.length).toBeGreaterThan(0);
    for (const size of sizes) expect(size).toMatch(/^var\(--(scale|size)-[\w-]+\)$/);
  });

  it('is a dialog with its own head, the star chart’s ×, and a body the screen draws', () => {
    const html = raw('index.html');
    expect(html).toMatch(/id="ledger-overlay"\s*\n\s*class="statecraft-overlay"/);
    const sheet = html.slice(html.indexOf('id="ledger-overlay"'), html.indexOf('<!-- ================= the capture sheet'));
    expect(sheet).toContain('<h2 class="statecraft-title">The Ledger</h2>');
    expect(sheet).toContain('class="ledger-subtitle"');
    expect(sheet).toContain('id="ledger-close" class="tech-close ledger-close"');
    expect(sheet).toContain('id="ledger-body" class="ledger-body"');
    expect(screen).toContain("overlay.querySelector<HTMLElement>('.ledger-subtitle')");
    expect(screen).toContain("import './ledgerScreen.css';");
  });
});

// --- the doors --------------------------------------------------------------

describe('the doors', () => {
  const screen = source('ledgerScreen.ts');

  it('opens on the tab the door names, and on food when it names none', () => {
    const open = region(screen, '    open(next?: YieldKey): void {', '    close: shell.close,');
    expect(open).toContain('voice = next ?? LEDGER_VOICES[0]!;');
    expect(open).toContain('shell.open();');
    expect(LEDGER_VOICES[0]).toBe('food');
    // The shell repaints a sheet already up, so a second chip pressed while the
    // Ledger stands opens that yield's tab.
    expect(source('modalShell.ts')).toContain('    if (isOpen()) {\n      options.draw();\n      return;\n    }');
  });

  it('is opened from each yield chip and from In play, on the yield they name', () => {
    const main = source('main.ts');
    expect(main).toContain('onOpenLedger: (key) => ledger?.open(key),');
    expect(main).toContain('openLedger: (voice) => ledger?.open(voice),');
    const bar = source('topBar.ts');
    expect(bar).toContain('onOpenLedger?: (key: YieldKey) => void;');
    const at = bar.indexOf('onOpenLedger(key)');
    expect(at).toBeGreaterThan(-1);
    const window = bar.slice(Math.max(0, at - 800), at + 200);
    expect(window).toContain("classList.add('civ-yield-clickable')");
    expect(window).toContain("setAttribute('role', 'button')");
    expect(window).toContain("event.key !== 'Enter' && event.key !== ' '");
  });

  it('moves between the tabs with the arrow keys', () => {
    const keys = region(screen, 'function onKey(', 'const shell = createModalShell({');
    expect(keys).toContain("event.key !== 'ArrowLeft' && event.key !== 'ArrowRight'");
    expect(keys).toContain('choose(LEDGER_VOICES[(at + step + LEDGER_VOICES.length) % LEDGER_VOICES.length]!);');
    expect(region(screen, 'const shell = createModalShell({', '  return {')).toContain('    onKey,');
  });

  it('keeps no curve: nothing is sampled or held between turns', () => {
    const main = source('main.ts');
    for (const gone of ['ledgerHistory', 'ledgerSample', 'createLedgerHistory']) expect(main, gone).not.toContain(gone);
    expect(region(main, '  ledger = createLedgerScreen({', 'gameDisposers.push(() => ledger?.dispose());')).not.toContain('history');
  });

  it('pushes its disposer into the register every per-game screen joins', () => {
    // Entry LVII: the Ledger binds a capturing `keydown` on the window like
    // every other sheet on the frame, so a leaked one would answer Escape for a
    // game that is over.
    expect(source('main.ts')).toContain('gameDisposers.push(() => ledger?.dispose());');
    const shell = source('modalShell.ts');
    expect(shell).toContain("window.addEventListener('keydown', onKeyDown, true)");
    expect(shell).toContain("window.removeEventListener('keydown', onKeyDown, true)");
    expect(screen).toContain('const shell = createModalShell({');
  });

  it('takes its turn in the one-sheet-at-a-time rule, both ways', () => {
    const main = source('main.ts');
    expect(main).toContain("screens.register(held('ledger', 'screen', () => ledger));");
    expect(main).toContain("onOpen: () => screens.opening('ledger'),");
  });
});

// --- the top bar's yield card -----------------------------------------------

describe('the top bar’s yield card', () => {
  const bar = source('topBar.ts');
  const card = region(bar, '  function yieldCard(key: YieldKey): Node {', '  function ledgerCardLine(');

  it('prints the Ledger’s rows for its yield, from the same reading', () => {
    expect(card).toContain('const view = ledgerView(state, playerId, key);');
    expect(card).toContain('for (const row of view.headings) {');
    expect(card).toContain('for (const row of view.costs) {');
    // A heading that pays nothing is left off: a card is short.
    expect(card.match(/if \(row\.amount === 0\) continue;/g)).toHaveLength(2);
    expect(region(bar, '  function ledgerCardLine(', '  function sheetButton(')).toContain('ledgerFigure(amount)');
  });

  it('prints no headline figure and no bank: the chip already shows both', () => {
    expect(card).not.toContain('per turn');
    expect(card).not.toContain('info-card-head');
    expect(card).not.toContain('readEmpire(');
    expect(card).not.toContain('BANKED');
    expect(card).not.toContain('reading.towns');
  });

  it('says a press opens the Ledger, and keeps the keyboard’s reach', () => {
    expect(card).toContain("if (onOpenLedger) box.append(element('p', 'ldg-card-hint', LEDGER_CARD_HINT));");
    expect(LEDGER_CARD_HINT).toBe('Press to open the Ledger');
    expect(bar).toContain('info.bind(item, () => yieldCard(key));');
    expect(bar).toContain('item.tabIndex = 0;');
  });
});

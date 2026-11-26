import { useFixtures } from './ledgerFoldFixtures';
useFixtures();
/**
 * **The deck, per card, and the lifetime tally** — batch S2 (`docs/flags.md`
 * (bbbbbb); the ruling: *"`PlayerStatecraft.tallies` per voice, one add a turn
 * in `collectYields` from `ledgerFold`'s statecraft class, schema 117"*).
 *
 * Four claims, each of which could be false with every screen still drawing:
 *
 *   1. **The cards add to the class.** `explainDeckLedger`'s lines, summed per
 *      voice, are `explainLedger`'s deck figures exactly — on a bench with flats,
 *      a building percentage and a percentage-only card, so the per-card split
 *      of the *gain* is exercised and not just the flats.
 *   2. **One add a turn, and one writer.** A two-turn state's tally grows by
 *      exactly the second turn's reading; the writer is called from the head of
 *      the `collectYields` phase and from nowhere else, and no other file in
 *      `src/sim` writes the field (both read off the source).
 *   3. **A print older than the tally reads as zero** and the writer opens the
 *      list rather than throwing — the migration's one sentence.
 *   4. **The order is history.** Rows stand in the order the cards first paid,
 *      and a card that stops paying keeps its row where it was.
 *
 * Core tier: one duel board, a few cards written onto a seat, two resolutions.
 * The byte-for-byte replay is in the slow sibling.
 */

import { describe, expect, it } from 'vitest';

import { BUILDING_IDS, isWonder } from '../../src/sim/buildingData';
import {
  IN_PLAY_METERS,
  additionalInPlayLinesOfTown,
  deckLinesOfCity,
  explainDeckLedger,
  explainInPlayMeters,
  explainLedger,
  foldDeckLedger,
  foldInPlayMeters,
  ledgerBagOfCity,
  recordDeckTally,
} from '../../src/sim/ledgerFold';
import { RULES } from '../../src/sim/rulesData';
import { emptyCityYields } from '../../src/sim/cities';
import { BELIEF_IDS } from '../../src/sim/religionData';
import { explainScore, foldScore } from '../../src/sim/score';
import { readEmpire, readWagerMetric } from '../../src/sim/readings';
import { CITY_YIELD_KEYS } from '../../src/sim/resourceData';
import { classifyCard } from '../../src/sim/ledgerClass';
import type { CityYieldLine } from '../../src/sim/yields/town';
import type { CardId, ORDER_IDS } from '../../src/sim/statecraftData';
import { type GameState, bumpRevision, citiesOf, createUnit, playerById } from '../../src/sim/state';
import { runEndOfTurn } from '../../src/sim/turn';
import { found, game } from './statecraftHelpers';

const SOURCES = import.meta.glob(['../../src/sim/*.ts', '../../src/sim/*/*.ts'], {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

/** One file's source with its comments taken out — the prose explains the rules. */
function source(file: string): string {
  const key = Object.keys(SOURCES).find((path) => path.endsWith(`/${file}`));
  if (key === undefined) throw new Error(`${file} was not globbed`);
  return SOURCES[key]!.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/**
 * The Ledger suite's own bench: a town with a market, a library and a wonder,
 * and three Orders that reach the deck's slice three different ways — a flat
 * in every town, a percentage over a building, and a percentage alone.
 */
function bench(): { state: GameState; playerId: number } {
  const { state } = game();
  const city = found(state, 0);
  city.population = 5;
  city.buildings.push('monument', 'library');
  const wonder = BUILDING_IDS.find((id) => isWonder(id));
  if (wonder) city.buildings.push(wonder);
  const sc = playerById(state, 0)!.statecraft;
  for (const order of ['commerceOpenMarket', 'commerceSaltTithes', 'travellersLetters'] as (typeof ORDER_IDS)[number][]) {
    if (!sc.orders.includes(order)) sc.orders.push(order);
    sc.slots.push({ card: order, sealedUntil: state.turn });
  }
  bumpRevision(state);
  return { state, playerId: 0 };
}

describe('the deck, per card', () => {
  it('adds up, card by card, to the statecraft class of the Ledger — voice for voice', () => {
    const { state, playerId } = bench();
    const lines = explainDeckLedger(state, playerId);
    expect(lines.length).toBeGreaterThan(1);
    const total = foldDeckLedger(lines);
    for (const voice of explainLedger(state, playerId)) {
      expect(total[voice.key], voice.key).toBe(voice.byClass.deck);
    }
    // And something in it: a bench whose deck paid nothing would pin nothing.
    let paid = 0;
    for (const key of CITY_YIELD_KEYS) paid += Math.abs(total[key]);
    expect(paid).toBeGreaterThan(0);
  });

  it('splits one town the way the class split does', () => {
    const { state, playerId } = bench();
    const city = citiesOf(state, playerId)[0]!;
    const perCard = foldDeckLedger(deckLinesOfCity(state, city));
    const byClass = ledgerBagOfCity(state, city).deck;
    for (const key of CITY_YIELD_KEYS) expect(perCard[key], key).toBe(byClass[key]);
  });

  it('credits a percentage-only card with a share of the gain, by its card', () => {
    // Rule input 3 pays nothing but a quarter more science in the capital
    // (ruling jj). Its line here is the gain it supplied, filed under *its* id.
    const { state, playerId } = bench();
    const lamp = explainDeckLedger(state, playerId).find((line) => line.card === 'travellersLetters');
    expect(lamp, 'the lamp has a line').toBeDefined();
    expect(lamp!.paid.science).toBeGreaterThan(0);
  });
});

describe('the lifetime tally', () => {
  it('grows by exactly the turn’s reading, once a turn', () => {
    const { state, playerId } = bench();
    const sc = playerById(state, playerId)!.statecraft;
    expect(sc.yieldTallies).toEqual([]);

    runEndOfTurn(state);
    const afterOne = JSON.parse(JSON.stringify(sc.yieldTallies)) as typeof sc.yieldTallies;
    expect(afterOne.length).toBeGreaterThan(0);

    // What the deck pays now is what the second resolution will add: the phases
    // before `collectYields` move nothing on this bench.
    const second = explainDeckLedger(state, playerId);
    runEndOfTurn(state);
    const afterTwo = sc.yieldTallies;
    expect(afterTwo.length).toBeGreaterThanOrEqual(afterOne.length);
    for (const row of afterTwo) {
      const was = afterOne.find((one) => one.card === row.card);
      const added = second.find((one) => one.card === row.card);
      for (const key of CITY_YIELD_KEYS) {
        expect(row.paid[key], `${row.card} ${key}`).toBe(
          (was?.paid[key] ?? 0) + (added?.paid[key] ?? 0),
        );
      }
    }
  });

  it('keeps a row in the order it first paid, and keeps it when the card stops paying', () => {
    const { state, playerId } = bench();
    const sc = playerById(state, playerId)!.statecraft;
    runEndOfTurn(state);
    const order = sc.yieldTallies.map((row) => row.card);
    const first = sc.yieldTallies[0]!;
    const kept = { ...first.paid };
    // Bench the whole council: nothing pays next turn, nothing is removed.
    sc.slots = sc.slots.map(() => null);
    bumpRevision(state);
    expect(explainDeckLedger(state, playerId)).toEqual([]);
    runEndOfTurn(state);
    expect(sc.yieldTallies.map((row) => row.card)).toEqual(order);
    expect(sc.yieldTallies[0]!.paid).toEqual(kept);
  });

  it('counts each named In play source while leaving ordinary income in its class', () => {
    const { state } = bench();
    const town = readEmpire(state, 0).towns[0]!;
    const zero = emptyCityYields();
    const cards: CardId[] = [
      'goddessOfTheHarvest', 'vigilOfArms', 'scholarsCrypt', 'imhotep',
      'alexanderTheGreat', 'unbrokenCharge', 'liturgy',
    ];
    const lines: CityYieldLine[] = cards.map((card) => ({
      ...zero, source: card, step: 3, card, class: classifyCard(card), gold: 2,
    }));
    lines.push(
      { ...zero, source: 'Wonder', step: 8, building: 'theOracle', class: 'wonders', gold: 2 },
      { ...zero, source: 'Luxury signature', step: 4, resource: 'spices', class: 'tiles', gold: 2 },
      { ...zero, source: 'Ground', step: 2, class: 'tiles', gold: 9 },
      { ...zero, source: 'Town', step: 1, class: 'other', gold: 7 },
    );
    const total = { ...zero, gold: (cards.length + 2) * 2 + 16 };
    const rows = additionalInPlayLinesOfTown(state, {
      ...town, total,
      reading: { ...town.reading, flats: total, lines, percents: [] },
    });
    expect(rows.map((row) => row.card).sort()).toEqual([...cards, 'theOracle', 'resource:spices'].sort());
    expect(rows.every((row) => row.paid.gold === 2)).toBe(true);
  });

  it('credits the paying belief on an ordinary library and shares only the net stage gain', () => {
    const { state } = bench();
    const town = readEmpire(state, 0).towns[0]!;
    const payer = BELIEF_IDS[0]!;
    const other = BELIEF_IDS[1]!;
    const zero = emptyCityYields();
    const rows = additionalInPlayLinesOfTown(state, {
      ...town,
      total: { ...zero, science: 16 },
      reading: {
        ...town.reading,
        flats: { ...zero, science: 10 },
        lines: [
          { ...zero, step: 9, class: 'religion', source: 'Belief on a library', card: payer, building: 'library', science: 3 },
          { ...zero, step: 8, class: 'buildings', source: 'Library', building: 'library', science: 7 },
        ],
        percents: [
          { yield: 'science', source: 'Belief bonus', card: payer, percent: 100, stage: 'city' },
          { yield: 'science', source: 'Belief penalty', card: other, percent: -40, stage: 'city' },
        ],
      },
    });
    expect(rows.map((row) => [row.card, row.paid.science])).toEqual([[payer, 9]]);
  });

  it('records the part of the army payroll that a card adds', () => {
    const { state } = game();
    const city = found(state, 0);
    createUnit(state, 0, 'warrior', city.col, city.row);
    const sc = playerById(state, 0)!.statecraft;
    sc.slots.push({ card: 'thePathfindersCompany', sealedUntil: state.turn });
    bumpRevision(state);
    recordDeckTally(state);
    const row = sc.inPlayYieldTallies?.find((entry) => entry.card === 'thePathfindersCompany');
    expect(row?.paid.gold).toBeLessThan(0);
  });

  it('reads the new score as soon as the lifetime tally records a payment', () => {
    const { state } = game();
    const city = found(state, 0);
    city.buildings.push('theOracle');
    const faithWeight = explainScore(state, 0).find((entry) => entry.voice === 'faith')!.weight;
    playerById(state, 0)!.statecraft.inPlayYieldTallies = [{
      card: 'theOracle', paid: { ...emptyCityYields(), faith: Math.ceil(1 / faithWeight) - 1 },
    }];
    bumpRevision(state);
    const before = readWagerMetric(state, 0, 'score');
    recordDeckTally(state);
    const expected = foldScore(explainScore(state, 0));
    expect(expected).toBeGreaterThan(before);
    expect(readWagerMetric(state, 0, 'score')).toBe(expected);
  });

  it('keeps a wonder’s payments after it leaves the city and excludes ordinary buildings', () => {
    const { state } = game();
    const city = found(state, 0);
    city.buildings.push('theOracle', 'library');
    bumpRevision(state);
    recordDeckTally(state);
    const sc = playerById(state, 0)!.statecraft;
    const oracle = sc.inPlayYieldTallies?.find((row) => row.card === 'theOracle');
    expect(oracle?.paid.faith).toBeGreaterThan(0);
    expect(sc.inPlayYieldTallies?.some((row) => row.card === 'library')).toBe(false);
    const paid = { ...oracle!.paid };
    city.buildings.splice(city.buildings.indexOf('theOracle'), 1);
    bumpRevision(state);
    recordDeckTally(state);
    expect(oracle!.paid).toEqual(paid);
  });

  it('is written from the head of the collectYields phase, and from nowhere else', () => {
    // The writer's one caller is the phase, before the banks.
    const turn = source('turn.ts');
    const phase = turn.slice(turn.indexOf('name: "collectYields"'), turn.indexOf('name: "growCities"'));
    const tally = phase.indexOf('recordDeckTally(state)');
    const banks = phase.indexOf('collectYields(state, report)');
    expect(tally).toBeGreaterThan(-1);
    expect(banks).toBeGreaterThan(tally);
    // And nobody else in the simulation calls it or writes the field.
    for (const [path, raw] of Object.entries(SOURCES)) {
      const file = path.slice(path.lastIndexOf('/') + 1);
      const text = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
      const calls = (text.match(/\brecordDeckTally\(/g) ?? []).length;
      if (file === 'turn.ts') expect(calls, path).toBe(1);
      else if (file === 'ledgerFold.ts') expect(calls, path).toBe(1);
      else expect(calls, path).toBe(0);
      const writes = (text.match(/yieldTallies\s*=[^=]|yieldTallies\.(push|splice)\(/g) ?? [])
        .length;
      if (file !== 'ledgerFold.ts' && file !== 'draft.ts') expect(writes, path).toBe(0);
    }
  });

  it('reads a print older than the tally as nothing, and opens the list on the next turn', () => {
    const { state, playerId } = bench();
    const sc = playerById(state, playerId)!.statecraft;
    delete (sc as { yieldTallies?: unknown }).yieldTallies;
    expect(foldDeckLedger(sc.yieldTallies ?? [])).toEqual(foldDeckLedger([]));
    expect(() => recordDeckTally(state)).not.toThrow();
    expect(sc.yieldTallies.length).toBeGreaterThan(0);
  });
});

// --- renown, happiness and authority from sources in play (schema 270) -------

/**
 * The ruling of 2026-11-26 (`docs/flags.md`, "The score"): the score also
 * counts the renown, happiness and authority that sources in play gave, summed
 * over the game. Happiness and authority are levels, so each turn adds the
 * level held that turn.
 */
describe('renown, happiness and authority from sources in play', () => {
  /** A town with two wonders, three ordinary buildings that pay the same things, and a card. */
  function board() {
    const { state } = game();
    const city = found(state, 0);
    city.buildings.push('templeOfArtemis', 'forbiddenCity', 'cathedral', 'monument', 'library');
    const sc = playerById(state, 0)!.statecraft;
    if (!sc.orders.includes('localClerks')) sc.orders.push('localClerks');
    sc.slots.push({ card: 'localClerks', sealedUntil: state.turn });
    bumpRevision(state);
    return { state, city, sc };
  }

  it('counts a wonder and a card, and leaves ordinary buildings out', () => {
    const { state } = board();
    const lines = explainInPlayMeters(state, 0);
    const row = (card: string) => lines.find((line) => line.card === card)?.paid;
    // The Temple of Artemis: two happiness and a renown a turn, off its row.
    expect(row('templeOfArtemis')).toEqual({ renown: 1, happiness: 2, authority: 0 });
    // The Forbidden City: five authority and two renown a turn.
    expect(row('forbiddenCity')).toEqual({ renown: 2, happiness: 0, authority: 5 });
    // Local Clerks: "Gain +3 authority".
    expect(row('localClerks')).toEqual({ renown: 0, happiness: 0, authority: 3 });
    // The cathedral's happiness, the monument's authority and the library's
    // renown are an ordinary building's, as the six yield tallies read them.
    for (const ordinary of ['cathedral', 'monument', 'library']) expect(row(ordinary), ordinary).toBeUndefined();
  });

  it('adds a level once for each turn it is held, and the score reads the sum', () => {
    const { state, sc } = board();
    const turn = foldInPlayMeters(explainInPlayMeters(state, 0));
    expect(turn.happiness).toBeGreaterThan(0);
    expect(turn.authority).toBeGreaterThan(0);
    expect(turn.renown).toBeGreaterThan(0);
    recordDeckTally(state);
    recordDeckTally(state);
    const held = foldInPlayMeters(sc.inPlayMeterTallies ?? []);
    for (const key of IN_PLAY_METERS) expect(held[key], key).toBe(turn[key] * 2);
    const lines = explainScore(state, 0);
    for (const key of IN_PLAY_METERS) {
      const line = lines.find((one) => one.voice === key)!;
      expect(line.count, key).toBe(Math.floor(held[key]));
      expect(line.weight, key).toBe(RULES.score.perInPlayMeter[key]);
      expect(line.value, key).toBe(Math.floor(line.count * line.weight));
    }
  });

  it('keeps a source’s row after it stops giving, and writes in one place', () => {
    const { state, city, sc } = board();
    recordDeckTally(state);
    const temple = sc.inPlayMeterTallies!.find((row) => row.card === 'templeOfArtemis')!;
    const kept = { ...temple.paid };
    city.buildings.splice(city.buildings.indexOf('templeOfArtemis'), 1);
    bumpRevision(state);
    recordDeckTally(state);
    expect(temple.paid).toEqual(kept);
    for (const [path, raw] of Object.entries(SOURCES)) {
      const file = path.slice(path.lastIndexOf('/') + 1);
      const text = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
      const writes = (text.match(/inPlayMeterTallies\s*(\?\?)?=[^=]|inPlayMeterTallies\.(push|splice)\(/g) ?? []).length;
      if (file === 'ledgerFold.ts') expect(writes, path).toBe(1);
      else expect(writes, path).toBe(0);
    }
  });
});

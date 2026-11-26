/**
 * **The score** — `docs/flags.md` item (uuuuu), 2026-09-15.
 *
 * The user: *"we need to draft a victory screen for completing the magnum opus,
 * and give the player a score based on their empire results and the yields from
 * their deck."*
 *
 * The ruling's own words are "a score is a rule-5 list", and that is what this
 * file pins. Five claims, every one of which could be false while the number at
 * the foot of the sheet still looked perfectly reasonable:
 *
 *   1. **The figure is the fold of the list.** A line folded without being
 *      printed would balance and would be invisible, and the sheet's whole
 *      promise is that a player can check the score by counting their own
 *      towns.
 *   2. **Every weight is off `rules.score`.** A figure written into the leaf is
 *      a balance number nobody can retune, which is the fault this ruling names
 *      in its own sentence ("the weights in `data/rules.json`'s `score` block,
 *      never in code").
 *   3. **Every line, every time.** The victory sheet prints a column per seat
 *      over one set of rows; a reading that dropped its empty lines would print
 *      a table whose rows meant something different in each column.
 *   4. **The Opus is the builder's**, off the claim register rather than off
 *      anybody's stones — a rival who stormed the town has taken a wonder, not
 *      a victory.
 *   5. **The deck's half is the lifetime tally**, folded per voice by the
 *      Ledger's own fold (batch S2, `docs/flags.md` (bbbbbb)), so the score and
 *      the Ledger's third band cannot come to disagree about what statecraft
 *      has paid — and a deck that paid last turn and pays nothing now still
 *      scores what it paid, which was V1's named sacrifice.
 *
 * Core tier: one duel board, a handful of counters written onto a seat, and a
 * fold.
 */

import { describe, expect, it } from 'vitest';

import { IN_PLAY_METERS, explainDeckLedger, foldDeckLedger, foldInPlayMeters } from '../../src/sim/ledgerFold';
import { CITY_YIELD_KEYS } from '../../src/sim/resourceData';
import { RULES } from '../../src/sim/rulesData';
import {
  explainScore,
  foldScore,
  isYieldVoice,
  opusBuildingId,
  standingArmyStrength,
  rivalUnitsAndCampsDefeated,
} from '../../src/sim/score';
import { buildingDef } from '../../src/sim/buildingData';
import { highestAge } from '../../src/sim/techData';
import { bumpRevision, citiesOf, playerById, createUnit } from '../../src/sim/state';
import { unitDef } from '../../src/sim/unitData';
import { rankStrengthLines } from '../../src/sim/ranks';
import { found, game } from './statecraftHelpers';

/** A board with a town on it and a seat that has done a few things. */
function bench() {
  const { state } = game();
  found(state, 0);
  const player = playerById(state, 0)!;
  player.greatPeopleRecruited = 2;
  player.citiesCaptured = 3;
  bumpRevision(state);
  return { state, player };
}

describe('the score', () => {
  it('counts rival defeats and cleared camps once each', () => {
    const { state, player } = bench();
    player.unitsKilled = 4;
    player.enemiesKilled = 12;
    player.campsCleared = 2;
    expect(rivalUnitsAndCampsDefeated(state, player.id)).toBe(6);
  });

  it('counts military base strength, ranks and applicable standing cards', () => {
    const { state, player } = bench();
    state.units = [];
    const bow = createUnit(state, 0, 'archer', 0, 0);
    const ship = createUnit(state, 0, 'trireme', 1, 0);
    createUnit(state, 0, 'worker', 0, 0);
    createUnit(state, 1, 'warrior', 2, 0);
    bow.experience = 100;
    bow.stamp = { strength: 9 };
    bow.timed = [{
      card: 'dominionBloodedSpears',
      expiresTurn: state.turn + 1,
      effect: {
        kind: 'conditionRule', when: { test: 'cityCountAtMost', value: 5 },
        then: [{ kind: 'combatLine', amount: 8, side: 'both', when: { test: 'always' } }],
      },
    }];
    player.statecraft.slots.push({ card: 'dominionBloodedSpears', sealedUntil: state.turn });
    citiesOf(state, 0)[0]!.buildings.push('greatLighthouse');
    bumpRevision(state);
    const ranks = rankStrengthLines(bow).reduce((sum, line) => sum + line.amount, 0);
    expect(ranks).toBeGreaterThan(0);
    expect(standingArmyStrength(state, 0)).toBe(
      unitDef(bow.type).combatStrength + unitDef(ship.type).combatStrength + ranks + 2 + 3,
    );
  });

  it('folds its own list, and prints every line it folded', () => {
    const { state } = bench();
    const lines = explainScore(state, 0);
    let sum = 0;
    for (const line of lines) {
      // The only arithmetic a line is allowed to have done.
      expect(line.value, line.label).toBe(Math.floor(line.count * line.weight));
      sum += line.value;
    }
    expect(foldScore(lines)).toBe(sum);
  });

  it('counts the empire off the empire, not off a figure of its own', () => {
    const { state, player } = bench();
    const lines = explainScore(state, 0);
    const line = (label: string) => lines.find((one) => one.label === label)!;

    let citizens = 0;
    for (const town of citiesOf(state, 0)) citizens += town.population;

    expect(line('Towns held').count).toBe(citiesOf(state, 0).length);
    expect(line('Citizens').count).toBe(citizens);
    expect(line('Technologies').count).toBe(player.techsResearched.length);
    expect(line('Beads kept')).toBeUndefined();
    expect(line('Great people called').count).toBe(2);
    expect(line('Towns taken by force').count).toBe(3);
    expect(line('The age reached').count).toBe(highestAge(player.techsResearched));
  });

  it('takes every weight off rules.score and holds none of its own', () => {
    const { state } = bench();
    const rules = RULES.score;
    const weights = new Map(explainScore(state, 0).map((line) => [line.label, line.weight]));
    expect(weights.get('Towns held')).toBe(rules.perTown);
    expect(weights.get('Citizens')).toBe(rules.perCitizen);
    expect(weights.get('Technologies')).toBe(rules.perTechnology);
    expect(weights.get('Wonders raised or held')).toBe(rules.perWonder);
    expect(weights.get('Great people called')).toBe(rules.perGreatPerson);
    expect(weights.get('Towns taken by force')).toBe(rules.perTownTaken);
    expect(weights.get('The age reached')).toBe(rules.perAge);
    // And the whole set: no line may carry a figure that is not on the sheet.
    const known = new Set<number>([
      rules.perTown,
      rules.perCitizen,
      rules.perTechnology,
      rules.perWonder,
      rules.perGreatPerson,
      rules.perTownTaken,
      rules.perAge,
      rules.theOpus,
      ...CITY_YIELD_KEYS.map((key) => rules.perDeckYield[key]),
      ...IN_PLAY_METERS.map((key) => rules.perInPlayMeter[key]),
    ]);
    for (const [label, weight] of weights) {
      expect(known.has(weight), `${label} carries a weight that is not in rules.score`).toBe(true);
    }
  });

  it('prints every line for every seat, however empty', () => {
    // The standings are a table. A seat that has founded nothing has the same
    // rows as the seat leading the world, or the columns do not line up.
    const { state } = bench();
    const mine = explainScore(state, 0).map((line) => line.label);
    const theirs = explainScore(state, 1).map((line) => line.label);
    expect(theirs).toEqual(mine);
    expect(mine.length).toBe(8 + CITY_YIELD_KEYS.length + IN_PLAY_METERS.length);
  });

  it('pays the Opus to the empire holding its stones, and to nobody else', () => {
    // There is no claim register for it — the closing row is a once-per-empire
    // culture building rather than a `wonder: true` one, so `claimWonder` never
    // writes it — and the line follows the stones like every other building's
    // pay. The *win* is `state.winnerId`, which is the builder and is not this.
    const { state } = bench();
    const opus = opusBuildingId();
    expect(opus, 'no building carries endsTheGame').toBeDefined();
    const name = buildingDef(opus!).name;
    const opusLine = (playerId: number) =>
      explainScore(state, playerId).find((line) => line.label === name)!;

    expect(opusLine(0).count).toBe(0);
    expect(opusLine(0).value).toBe(0);

    citiesOf(state, 0)[0]!.buildings.push(opus!);
    bumpRevision(state);
    expect(opusLine(0).count).toBe(1);
    expect(opusLine(0).value).toBe(RULES.score.theOpus);
    expect(opusLine(1).count).toBe(0);
  });

  it('reads the deck off the lifetime tally, voice for voice', () => {
    const { state, player } = bench();
    player.statecraft.yieldTallies = [
      {
        card: 'theCountryFair',
        paid: { food: 0, production: 120, gold: 30, science: 0, culture: 0, faith: 0 },
      },
      {
        card: 'thePalaceSchools',
        paid: { food: 0, production: 0, gold: 0, science: 75, culture: 0, faith: 2 },
      },
    ];
    bumpRevision(state);
    const lines = explainScore(state, 0);
    const tally = foldDeckLedger(player.statecraft.yieldTallies);
    for (const key of CITY_YIELD_KEYS) {
      const line = lines.find((one) => one.voice === key)!;
      expect(line.count, key).toBe(tally[key]);
      expect(line.weight, key).toBe(RULES.score.perDeckYield[key]);
    }
    // And the nine are marked rather than found by their words: the labels are
    // the one thing on this list that may be rewritten. Six are yields.
    const marked = lines.filter((line) => line.voice !== undefined);
    expect(marked).toHaveLength(CITY_YIELD_KEYS.length + IN_PLAY_METERS.length);
    expect(marked.filter((line) => isYieldVoice(line.voice!)).map((line) => line.voice)).toEqual([...CITY_YIELD_KEYS]);
  });

  it('adds other In play sources to the lifetime score', () => {
    const { state, player } = bench();
    const paid = { food: 0, production: 0, gold: 30, science: 15, culture: 0, faith: 0 };
    player.statecraft.yieldTallies = [{ card: 'thePalaceSchools', paid }];
    player.statecraft.inPlayYieldTallies = [{ card: 'resource:spices', paid }];
    const lines = explainScore(state, 0);
    expect(lines.find((line) => line.voice === 'gold')?.count).toBe(60);
    expect(lines.find((line) => line.voice === 'science')?.count).toBe(30);
  });

  it('scores a deck that paid last turn and pays nothing now', () => {
    // V1's sacrifice, retired: the deck's lines are history, not this turn.
    const { state, player } = bench();
    expect(explainDeckLedger(state, 0)).toEqual([]);
    player.statecraft.yieldTallies = [
      {
        card: 'theScribes',
        paid: { food: 0, production: 0, gold: 0, science: 40, culture: 0, faith: 0 },
      },
    ];
    bumpRevision(state);
    const science = explainScore(state, 0).find((line) => line.voice === 'science')!;
    expect(science.count).toBe(40);
    expect(science.value).toBe(Math.floor(40 * RULES.score.perDeckYield.science));
  });

  it('reads a seat from a print older than the tally as a deck that paid nothing', () => {
    const { state, player } = bench();
    delete (player.statecraft as { yieldTallies?: unknown }).yieldTallies;
    bumpRevision(state);
    for (const line of explainScore(state, 0)) {
      if (line.voice !== undefined) expect(line.count, line.voice).toBe(0);
    }
  });

  it('adds renown, happiness and authority from sources in play, marked by their voice', () => {
    // The ruling of 2026-11-26 (`docs/flags.md`, "The score"): renown a point at
    // a time, happiness and authority a point for each turn held, summed over
    // the game, with weights in `rules.score.perInPlayMeter`.
    const { state, player } = bench();
    player.statecraft.inPlayMeterTallies = [
      { card: 'theOracle', paid: { renown: 40, happiness: 0, authority: 0 } },
      { card: 'localClerks', paid: { renown: 0, happiness: 12.5, authority: 30 } },
    ];
    bumpRevision(state);
    const lines = explainScore(state, 0);
    const held = foldInPlayMeters(player.statecraft.inPlayMeterTallies);
    expect(RULES.score.perInPlayMeter).toEqual({ renown: 0.04, happiness: 0.2, authority: 0.2 });
    for (const key of IN_PLAY_METERS) {
      const line = lines.find((one) => one.voice === key)!;
      expect(isYieldVoice(line.voice!)).toBe(false);
      expect(line.count, key).toBe(Math.floor(held[key]));
      expect(line.weight, key).toBe(RULES.score.perInPlayMeter[key]);
      // Hard rule 7: the label is words, the count and the weight are columns.
      expect(line.label, key).not.toMatch(/\d/);
    }
    expect(lines.find((one) => one.voice === 'renown')!.value).toBe(1);
    expect(lines.find((one) => one.voice === 'happiness')!.value).toBe(2);
    expect(lines.find((one) => one.voice === 'authority')!.value).toBe(6);
    expect(lines.find((one) => one.voice === 'happiness')!.label).toBe('Happiness from cards in play');
  });

  it('reads a seat with no meter tally as sources that gave nothing', () => {
    const { state } = bench();
    for (const line of explainScore(state, 0)) {
      if (line.voice !== undefined && !isYieldVoice(line.voice)) expect(line.count, line.voice).toBe(0);
    }
  });
});

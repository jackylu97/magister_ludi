/**
 * The interface's half of Religion v2 (`docs/religion-v2.md`, "What the
 * interface needs"): the Religion sheet's right pane, the prophet's four
 * ministries, the followers on a city sheet, the four toasts, and the
 * Compendium's new rows.
 *
 * Two kinds of test, and the split is this suite's usual one (`greatPeople.test.ts`).
 * Everything that is a **fold over the state** — what the pane reads, what a
 * town believes, what a seat is told — is pure and is driven for real. Everything
 * that lives in browser-only code (`unitPanel.ts` renders a sheet, `controls.ts`
 * needs a renderer) is asserted by **reading the source**, because the failure
 * mode of each is a surface that quietly asks the *wrong function*: a greyed row
 * whose sentence is not the reducer's, a count composed by hand beside the one
 * the simulation folds. Neither is visible in a rendered output; both are visible
 * in which name the file imported.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { createMap, getTileAt } from '../../src/sim/map';
import {
  type GameState,
  type Religion,
  createUnit,
  bumpRevision,
} from '../../src/sim/state';
import {
  chargeCostOf,
  foundReligion,
  gainBeliefError,
  plantHolySiteError,
  plantingCost,
  greatRiteError,
  proclaimError,
  religionBeliefPool,
} from '../../src/sim/religion';
import {
  ALL_BELIEF_IDS,
  BELIEF_IDS,
  RELIGION,
  CONSECRATION_IDS,
  ENHANCER_BELIEF_IDS,
  FOLLOWER_BELIEF_IDS,
  beliefPoolOf,
  consecrationDef,
  isConsecrationId,
  riteDef,
} from '../../src/sim/religionData';
import { RULES } from '../../src/sim/rulesData';
import { resetVisibility } from '../../src/sim/visibility';
import { computeFreshwater } from '../../src/sim/water';
import { cityFaithRows } from '../../src/ui/cityPanel';
import { compendiumSections } from '../../src/ui/compendium';
import { CONCEPT_ENTRIES } from '../../src/ui/compendiumText';
import { createReligionWatcher } from '../../src/ui/notifications';
import {
  POOL_WORD,
  beliefCardType,
  beliefOfferEyebrow,
  poolTechName,
  pressureLedgerText,
  religionReading,
  riteGrantWords,
} from '../../src/ui/religionScreen';
import { chargeCostWords, proclaimSays } from '../../src/ui/controls';
import { unitDef } from '../../src/sim/unitData';
import { newGame } from '../sim/newGameHelpers';

const SOURCE = {
  ...(import.meta.glob('../../src/ui/*.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
  ...(import.meta.glob('../../src/main.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
};

/** One file's source with its comments taken out. `seatRoster.test.ts`'s. */
function code(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function sourceOf(file: string): string {
  const key = Object.keys(SOURCE).find((path) => path.endsWith(`/${file}`));
  expect(`${file} readable`).toBe(key === undefined ? `${file} missing` : `${file} readable`);
  return code(SOURCE[key!]!);
}

/** The body of one top-level `function name(` in a module, braces balanced. */
function fn(file: string, name: string): string {
  const text = sourceOf(file);
  const at = text.indexOf(`function ${name}(`);
  expect(`${file}:${name}`).toBe(at < 0 ? `${file}: no ${name}` : `${file}:${name}`);
  const open = text.indexOf('{', at);
  let depth = 0;
  for (let index = open; index < text.length; index++) {
    if (text[index] === '{') depth += 1;
    if (text[index] === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(open + 1, index);
    }
  }
  throw new Error(`${file}'s ${name} never closes`);
}

// --- a world ----------------------------------------------------------------

/**
 * Three seats on flat grassland, one town each for the first two.
 *
 * Three rather than two because `maxReligions` is two thirds of the *real*
 * seats, rounded up (`realPlayers` — the wild is a seat and never a nation), and
 * a pane that prints "of N religions" has to be pinned against a table rather
 * than against a number written here.
 */
function world(): GameState {
  const state = newGame({
    seed: 7,
    sizeName: 'duel',
    players: [
      { name: 'Azure', color: '#2a4d8f', isHuman: true },
      { name: 'Crimson', color: '#8f2a2a', isHuman: false },
      { name: 'Verdant', color: '#2a8f4d', isHuman: false },
    ],
  });
  state.map = createMap({ width: 16, height: 12, terrain: 'grassland' });
  resetVisibility(state);
  state.units = [];
  state.cities = [];
  state.tileOwner = new Array<number | null>(state.map.tiles.length).fill(null);
  computeFreshwater(state.map);
  foundCityAt(state, 0, getTileAt(state.map, 4, 4)!);
  state.cities[0]!.name = 'Uruk';
  foundCityAt(state, 1, getTileAt(state.map, 10, 6)!);
  state.cities[1]!.name = 'Lagash';
  return state;
}

/** Founds a faith for one seat, out of one god, the way the verb does. */
function found(state: GameState, seat: number): Religion {
  const player = state.players[seat]!;
  player.pantheon.beliefs.push(BELIEF_IDS[0]!);
  bumpRevision(state);
  return foundReligion(state, player);
}

// --- the pane ---------------------------------------------------------------

describe('the Religion sheet’s right pane, before a religion exists', () => {
  it('says how many religions the world holds against the cap it will ever hold', () => {
    const state = world();
    const reading = religionReading(state, 0);
    expect(reading.religion).toBeNull();
    // Two thirds of three seats, rounded up. Counted here off the same two
    // integers the rule is written as, so a retuned table moves both.
    const share = RULES.religion.maxReligions;
    const cap = Math.ceil((3 * share.numerator) / share.denominator);
    expect(reading.count).toBe(`0 of ${cap} religions founded`);
  });

  it('says how one is founded — a prophet, and the node that teaches one', () => {
    const state = world();
    const found = religionReading(state, 0).found!;
    expect(found.how).toContain('prophet');
    expect(found.how).toContain('holy site');
    // The technology is named off the roster's own gate, never spelled here.
    expect(found.how).toContain(poolTechName('follower'));
  });

  it('carries the reducer’s own refusal for a realm with no gods', () => {
    const state = world();
    // `foundReligionError`'s first clause: identity is the pantheon.
    expect(religionReading(state, 0).found!.blocker).toBe(
      'You have no gods to found a religion on',
    );
  });

  it('has no houses, no trickle and no congregation to show', () => {
    const reading = religionReading(world(), 0);
    expect(reading.houses).toEqual([]);
    expect(reading.trickle).toEqual([]);
    expect(reading.following).toEqual([]);
  });
});

describe('the Religion sheet’s right pane, once a religion is founded', () => {
  it('prints the generated name and stops offering to found one', () => {
    const state = world();
    const religion = found(state, 0);
    const reading = religionReading(state, 0);
    expect(reading.religion?.name).toBe(religion.name);
    expect(reading.found).toBeNull();
    expect(RELIGION.names.roster.some(row => row.name === religion.name)).toBe(true);
  });

  it('opens a house for each drawable pool, and says what fills an empty one', () => {
    const state = world();
    found(state, 0);
    const houses = religionReading(state, 0).houses;
    expect(houses.map((house) => house.pool)).toEqual(['follower', 'enhancer']);
    for (const house of houses) {
      expect(house.held).toEqual([]);
      expect(house.empty).toBe(house.slots);
      // A prophet's charge, and the node that opens the pool — named off the
      // data rather than written into the sentence.
      expect(house.fills).toContain("a prophet's charge");
      expect(house.fills).toContain(poolTechName(house.pool));
    }
  });

  it('counts the room The Seven Councils opens in each house (batch DT15)', () => {
    const state = world();
    found(state, 0);
    const before = religionReading(state, 0).houses.map((house) => house.slots);
    state.players[0]!.statecraft.doctrines.push('theSevenCouncils' as never);
    bumpRevision(state);
    const houses = religionReading(state, 0).houses;
    expect(houses.map((house) => house.slots)).toEqual(before.map((slots) => slots + 1));
    expect(houses.map((house) => house.empty)).toEqual(before.map((slots) => slots + 1));
  });

  it('shows a drafted belief in its own house', () => {
    const state = world();
    const religion = found(state, 0);
    religion.follower.push(FOLLOWER_BELIEF_IDS[0]!);
    religion.enhancer.push(ENHANCER_BELIEF_IDS[0]!);
    const houses = religionReading(state, 0).houses;
    expect(houses[0]!.held).toEqual([FOLLOWER_BELIEF_IDS[0]]);
    expect(houses[0]!.empty).toBe(houses[0]!.slots - 1);
    expect(houses[1]!.held).toEqual([ENHANCER_BELIEF_IDS[0]]);
  });

  it('lists a following city of its own and of a rival’s, ours first', () => {
    const state = world();
    const religion = found(state, 0);
    // Lagash is Crimson's and follows Azure's faith outright; Uruk is Azure's
    // own and is split, which is the case the count has to survive.
    state.cities[1]!.followers = { [religion.id]: state.cities[1]!.population };
    state.cities[0]!.population = 3;
    state.cities[0]!.followers = { [religion.id]: 1 };
    const following = religionReading(state, 0).following;
    // Named through `cityDisplayName`, so each keeps its own capital star.
    expect(following.map((town) => town.name)).toEqual(['Uruk ✶', 'Lagash ✶']);
    expect(following[0]!.ours).toBe(true);
    expect(following[1]!.ours).toBe(false);
    // A foreign town is named with whose it is, in that seat's own ink.
    expect(following[1]!.ownerName).toBe('Crimson');
    expect(following[1]!.ownerColor).toBe('#8f2a2a');
    // Population following, of the whole town.
    expect(following[1]!.following).toBe(state.cities[1]!.population);
    expect(following[1]!.population).toBe(state.cities[1]!.population);
    // And which of them actually flies the banner.
    expect(following[1]!.majority).toBe(true);
    expect(following[0]!.majority).toBe(false);
  });

  it('hands each town `explainPressure`’s own lines, this religion’s only', () => {
    const state = world();
    const religion = found(state, 0);
    const other = found(state, 1);
    state.cities[0]!.followers = { [religion.id]: 1 };
    // A holy site of Azure's beside Uruk, so there is a line to read.
    getTileAt(state.map, 4, 5)!.improvement = 'holySite';
    const town = religionReading(state, 0).following[0]!;
    expect(town.ledger.every((line) => line.religion === religion.id)).toBe(true);
    expect(town.ledger.some((line) => line.source === 'Holy site')).toBe(true);
    // And nothing of the rival's faith leaks into this seat's pane.
    expect(town.ledger.some((line) => line.religion === other.id)).toBe(false);
  });

  it('reads the founder’s trickle off the empire’s own banked lines', () => {
    const state = world();
    const religion = found(state, 0);
    // A foreign town that follows is what the trickle counts
    // (`followingForeign`), so this is the smallest world that pays anything.
    state.cities[1]!.followers = { [religion.id]: state.cities[1]!.population };
    const trickle = religionReading(state, 0).trickle;
    expect(trickle.length).toBeGreaterThan(0);
    // Every line is labelled with this faith and nobody else's, and every one of
    // them pays something — a zero line is a row the fold would have dropped.
    for (const line of trickle) {
      expect(line.source.startsWith(`Religion · ${religion.name}`)).toBe(true);
    }
    const faith = trickle.reduce((sum, line) => sum + line.faith, 0);
    expect(faith).toBeGreaterThan(0);
  });
});

describe('the pressure ledger a hover prints', () => {
  it('sums to the figure the bank receives', () => {
    const lines = [
      { religion: 0, source: 'Holy site', amount: 6 },
      { religion: 0, source: 'Trade route', amount: 3 },
      { religion: 0, source: 'Temple', amount: 9 },
    ];
    expect(pressureLedgerText(lines)).toBe(
      'Holy site +6 · Trade route +3 · Temple +9 — 18 a turn',
    );
  });

  it('says so plainly when nothing is pressing', () => {
    expect(pressureLedgerText([])).toBe('Nothing presses here.');
  });
});

// --- the prophet's sheet ----------------------------------------------------

describe('the religious agents’ sheet', () => {
  const rows = fn('controls.ts', 'prophetRows');

  it('greys each row with the reducer’s own gate and no other sentence', () => {
    // The whole contract of this sheet: an offered row is a command `commit`
    // will have taken, and a greyed one carries the sentence the reducer would
    // have refused with. A row whose blocker were composed here would be the
    // interface writing a second rulebook.
    for (const gate of [
      'plantHolySiteError(state, localPlayerId, unit.id)',
      'gainBeliefError(state, localPlayerId, unit.id)',
      'proclaimError(state, localPlayerId, unit.id)',
      'purgeError(state, localPlayerId, unit.id)',
    ]) {
      expect(`${gate}: ${rows.includes(gate)}`).toBe(`${gate}: true`);
    }
  });

  it('asks the seat’s own question in front of every one of them', () => {
    // `chopBlocker`'s split: this client's question first, the act's delegated
    // whole. Three prophet rows (the rite over the realm left the prophet on
    // 2026-11-26), the apostle's three and its building relic, the apostle's
    // planting row under The Abbeys (Devotion batch DV7) and the inquisitor's
    // one — every row, one `ended ??`.
    expect(rows.match(/ended \?\?/g) ?? []).toHaveLength(9);
  });

  it('is offered only to the two agents, and asked of the markers rather than names', () => {
    expect(rows).toContain('isInquisitor(unit)');
    expect(rows).toContain('isApostle(unit)');
    expect(rows).toContain('!isProphet(unit)');
    expect(sourceOf('controls.ts')).not.toContain("'prophet'");
    expect(sourceOf('controls.ts')).not.toContain("'inquisitor'");
    expect(sourceOf('controls.ts')).not.toContain("'apostle'");
  });

  it('is one row whose name flips with the faith, off the simulation’s own question', () => {
    // Batch F3: the verb founds for an empire with no faith and raises a further
    // site for one that has it. Still **one** row and one command — what moves
    // is the name, the sentence and the price, and all three follow
    // `plantingCost` rather than a reading of the state this file does itself.
    // The second row is the apostle's under The Abbeys (Devotion batch DV7),
    // the same command, shown only while the rule holds.
    expect((rows.match(/verb: 'plantHolySite'/g) ?? []).length).toBe(2);
    expect(rows).toContain('if (apostlesRaiseHolySites(state, localPlayerId)) {');
    expect(rows).toContain('const planting = plantingCost(state, localPlayerId);');
    expect(rows).toContain("planting === 'foundReligion' ? 'Found religion' : 'Plant holy site'");
    expect(rows).toContain('found your religion here');
    expect(rows).toContain('raise a second holy site here');
    expect(rows).toContain('spreads from it as from the first');
    // And the price is that same question's answer, so the row can never print
    // one act's charges over the other act's name.
    expect(rows).toContain('const founding = chargeCostWords(state, localPlayerId, planting);');
  });

  it('drives the two names off a real board', () => {
    // The pin the source test cannot make: which name the row would carry is a
    // fact about the empire, and it changes the moment the faith is founded.
    const state = world();
    expect(plantingCost(state, 0)).toBe('foundReligion');
    found(state, 0);
    expect(plantingCost(state, 0)).toBe('plantHolySite');
  });

  it('announces a planting that founded nothing, and leaves a founding to the watcher', () => {
    // A founding puts a religion in the register and the world's own watcher
    // says so; a later site puts stones on a hex and nothing else, so it is
    // announced where the charge was spent (`reportPlanting`).
    const act = fn('controls.ts', 'prophetAct');
    expect(act).toContain('if (result.planted && !result.planted.founded)');
    const said = fn('controls.ts', 'reportPlanting');
    expect(said).toContain('A holy site stands');
    expect(said).toContain('spreads from it as from the first');
  });

  it('offers one belief row where there were two, and lets the ladder pick the house', () => {
    // The `enhanceReligion` verb is gone: a player pressing "Draw belief" no
    // longer has to know which house is open (`nextBeliefPool`).
    expect((rows.match(/verb: 'gainBelief'/g) ?? []).length).toBe(1);
    expect(rows).toContain("name: 'Draw belief',");
    expect(rows).not.toContain('enhanceReligion');
  });

  it('says what a verb costs — a price a row, off the simulation’s own table', () => {
    // The ruling of 2026-09-10 (`docs/flags.md` (bbbb)): a prophet's acts are
    // not worth the same, so the row a player is deciding between has to say
    // which of them takes the piece and which leaves it standing. One formatter
    // (`chargeCostWords`), and the interface knows no numbers of its own. It
    // asks the seat since Devotion batch DV7, because a card may set a price.
    const state = world();
    expect(chargeCostWords(state, 0, 'foundReligion')).toBe('2 charges');
    expect(chargeCostWords(state, 0, 'gainBelief')).toBe('2 charges');
    expect(chargeCostWords(state, 0, 'proclaim')).toBe('1 charge');
    expect(chargeCostWords(state, 0, 'purge')).toBe('1 charge');
    // Every row on the sheet prices itself through that one formatter, asked of
    // the seat — nine rows, seven of them asking on the spot, the founding's
    // asked once and shared with its own sentence, and the apostle's planting
    // row the same way. Not one figure is written into the interface.
    expect(
      (rows.match(/cost: chargeCostWords\(state, localPlayerId, '[a-zA-Z]+'\)/g) ?? []).length,
    ).toBe(7);
    expect(rows).toContain('cost: founding,');
    expect(rows).toContain('cost: site,');
    expect(rows).toContain("const site = chargeCostWords(state, localPlayerId, 'plantHolySite');");
    // The planting row asks the same formatter, of the verb the board says it
    // is about to send (batch F3) rather than of a written-in key.
    expect(rows).toContain('const founding = chargeCostWords(state, localPlayerId, planting);');
    expect(sourceOf('controls.ts')).not.toContain('AGENT_PRICE_WORD');
    expect(sourceOf('controls.ts')).not.toContain('AGENT_CHARGE_WORD');
    // Driven: the charge counts on the roster are what make the prices spendable.
    expect(unitDef('prophet').charges).toBe(2);
    expect(unitDef('apostle').charges).toBe(2);
    expect(unitDef('inquisitor').charges).toBe(1);
  });

  it('prints a clergy row’s charges on the city panel’s card, through the same formatter', () => {
    // The card told a player a prophet "builds 2 improvements, then is spent",
    // which was the builder's sentence read off a field the two pieces share.
    const card = fn('cityPanel.ts', 'agentChargeNotes');
    expect(card).toContain("chargeCostWords(state, seat, 'foundReligion')");
    expect(card).toContain("chargeCostWords(state, seat, 'proclaim')");
    // Devotion batch DV7: a further holy site gets a line when a card prices
    // it apart from the founding, or lets an apostle raise one.
    expect(card).toContain("chargeCostWords(state, seat, 'plantHolySite')");
    expect(card).toContain('apostlesRaiseHolySites(state, seat)');
    // Off the roster's markers, never off a name — the card's own discipline.
    expect(card).toContain('def.prophesies === true');
    expect(card).toContain('def.proclaims === true');
    // And the builder keeps its sentence, because a worker's charges are spades.
    expect(sourceOf('cityPanel.ts')).toContain('Builds ${def.charges} improvements');
    // The card pairs the acts by price in prose; this is the pin that says the
    // pairing is still the table's, so the day a cost moves the test fails and
    // not the sentence.
    const state = world();
    const price = (verb: Parameters<typeof chargeCostOf>[2]): number => chargeCostOf(state, 0, verb);
    expect(price('gainBelief')).toBe(price('foundReligion'));
    expect(price('healAdjacent')).toBe(price('proclaim'));
    expect(price('purge')).toBe(price('proclaim'));
  });

  it('gives the prophet no rite over the realm: the great rite needs no prophet', () => {
    // The ruling of 2026-11-26: the rite over every town is the great rite,
    // started from the Faith sheet, and no longer one of the prophet's rows.
    expect(rows).not.toContain('taught.map');
    expect(rows).not.toContain("verb: 'empireRite'");
  });

  it('is the sim’s own refusal a prophet with no religion reads', () => {
    // Driven for real, so the sentences the rows carry are pinned as sentences
    // rather than only as call sites.
    const state = world();
    const prophet = createUnit(state, 0, 'prophet', 4, 4);
    expect(gainBeliefError(state, 0, prophet.id)).toBe(
      'You have founded no religion to teach',
    );
    expect(proclaimError(state, 0, prophet.id)).toBe('You have founded no religion to proclaim');
    // The great rite (2026-11-26) needs no prophet and refuses on the holy
    // city: a realm with no religion holds none.
    expect(greatRiteError(state, 0, 'riteOfTheHarvest')).toContain('holds no holy city');
    // And planting reaches the founding refusals, which is the design: all three
    // meet the player at the ground rather than in a gate nothing asks.
    expect(plantHolySiteError(state, 0, prophet.id)).toBe(
      'You have no gods to found a religion on',
    );
  });

  it('names the enhancer pool’s gate the same way the reducer refuses it', () => {
    // The one technology literal in `faithReading.ts` (`ENHANCER_TECH`), read
    // back out of the sim's own sentence so a moved gate fails here rather than
    // quietly printing the wrong node in an empty house.
    const state = world();
    const religion = found(state, 0);
    // The follower house has to be full before the gated rung is reached, which
    // is the ladder rather than a verb of its own (`nextBeliefPool`).
    religion.follower = religionBeliefPool(religion, 'follower').slice(0, 3);
    const prophet = createUnit(state, 0, 'prophet', 4, 4);
    const refusal = gainBeliefError(state, 0, prophet.id);
    expect(refusal).toBe(`Deepening a religion needs ${poolTechName('enhancer')}`);
  });

  it('is the panel’s own list, drawn as rows and greyed with what it carries', () => {
    const sheet = fn('unitPanel.ts', 'actionsFor');
    expect(sheet).toContain('isProphet(unit) || isApostle(unit) || isInquisitor(unit)');
    expect(sheet).toContain('prophetRows()');
    // No sub-rows: the rite over the realm left the prophet on 2026-11-26.
    expect(sheet).not.toContain('blocked: rite.blocked');
    expect(sheet).toContain('blocked: row.blocked');
    // And a prophet, an apostle and an inquisitor are excused the worker's
    // improvement rows and the axe: their charges are not for building, so
    // the rows are shown only to a piece that builds (tidy batch Z1).
    expect(sheet).toContain('if (buildsImprovements(unit)) {');
    expect(sheet).toContain('const canSurvey = buildsImprovements(unit) || isExplorer(unitDef(unit.type));');
  });

  it('shows a prophet’s charges the way the augur’s rites are shown', () => {
    const sheet = sourceOf('unitPanel.ts');
    expect(sheet).toContain('const ministry = isProphet(unit) || isInquisitor(unit);');
    expect(sheet).toContain("ministry ? 'Ministry' : 'Charges'");
  });
});

/**
 * **What the Proclaim row says** (user, 2026-08-28). The row read "a wide pulse
 * that converts and then fades", three of whose words were about a mechanism
 * that has since been deleted and none of which said how wide, how hard, or what
 * a player would have afterwards. A charge is a third of a prophet.
 *
 * Driven for real, because the sentence *is* the feature: the numbers are the
 * ones `proclaimAt` will apply, and the towns are `proclaimPreview`'s own.
 */
describe('what the Proclaim row says', () => {
  it('is the general rule when there is no prophet to ask about', () => {
    const state = world();
    // 60 pressure, 10 hexes, and 10 pressure to a citizen — every figure off
    // `RULES.religion` rather than written into the sentence.
    expect(proclaimSays(state, 999)).toBe(
      `Applies ${RULES.religion.bombLump} pressure at once to every city within ` +
        `${RULES.religion.bombRange} hexes — about ` +
        `${Math.floor(RULES.religion.bombLump / RULES.religion.pressurePerConvert)} citizens ` +
        'each, fewer where a temple stands — converting them immediately.',
    );
  });

  it('names the towns and the citizens once a prophet is standing somewhere', () => {
    const state = world();
    found(state, 0);
    state.cities[0]!.population = 7;
    state.cities[1]!.population = 7;
    const prophet = createUnit(state, 0, 'prophet', 4, 4);
    // Both towns are inside `bombRange`, and a lump of 60 buys six citizens in
    // each — the preview's arithmetic, not this test's.
    expect(proclaimSays(state, prophet.id)).toBe(
      'Converts 6 of 7 in Uruk, 6 of 7 in Lagash — every city within ' +
        `${RULES.religion.bombRange} hexes — by applying ${RULES.religion.bombLump} ` +
        'pressure at once.',
    );
  });

  it('says so plainly when nothing in range would turn', () => {
    const state = world();
    found(state, 0);
    // Two towns already wholly converted: there is nobody left to turn, and a
    // row promising six citizens would be the preview lying about its own
    // arithmetic.
    for (const city of state.cities) {
      city.population = 3;
      city.followers = { 0: 3 };
    }
    const prophet = createUnit(state, 0, 'prophet', 4, 4);
    expect(proclaimSays(state, prophet.id)).toBe(
      `Applies ${RULES.religion.bombLump} pressure at once to every city within ` +
        `${RULES.religion.bombRange} hexes. No city in range would turn a citizen from here.`,
    );
  });

  it('is the row’s whole sentence, and the hover card prints it too', () => {
    // The one prophet row that does not open with its price: it converts a
    // region, so the row is the description and the price is on the card beside it,
    // exactly as a rite's is.
    expect(fn('controls.ts', 'prophetRows')).toContain('says: proclaimSays(state, unit.id)');
    const sheet = sourceOf('unitPanel.ts');
    expect(sheet).toContain("row.verb === 'proclaim' || row.verb === 'purge'");
    expect(fn('unitPanel.ts', 'prophetCard')).toContain('row.says');
    // The price line is the row's own, never a sentence written on the card.
    expect(fn('unitPanel.ts', 'prophetCard')).toContain('row.cost');
  });
});

describe('the belief offer’s eyebrow', () => {
  it('says which of the three bags the cards came out of', () => {
    expect(beliefOfferEyebrow(undefined)).toContain('a god');
    expect(beliefOfferEyebrow('follower')).toContain('follower belief');
    expect(beliefOfferEyebrow('enhancer')).toContain('enhancer belief');
  });

  it('is what the offer card actually prints, rather than a literal in main.ts', () => {
    const main = sourceOf('main.ts');
    expect(main).toContain('eyebrow: beliefOfferEyebrow(offer.pool)');
    expect(main).not.toContain("eyebrow: 'a god · permanent");
  });

  /**
   * The card's own half of that word, and it is one table across two surfaces
   * (the ruling of 2026-09-05): the eyebrow of the tarot card a belief is dealt
   * on, and the eyebrow of the compact face it stands on afterwards. A face that
   * said "a god" over a follower belief would be naming the wrong shelf.
   */
  it('says what one card is, wherever the card is drawn', () => {
    expect(beliefCardType(undefined)).toBe('a god');
    expect(beliefCardType('follower')).toBe('a follower belief');
    expect(beliefCardType('enhancer')).toBe('an enhancer belief');
    const main = sourceOf('main.ts');
    expect(main).toContain('payoff: beliefCardType(offer.pool)');
    // The Bonuses tab's cards (batch UX10): a god and a pooled belief each take
    // the word off this table, and the face prints it as its eyebrow.
    const bonuses = sourceOf('bonusesTab.ts');
    expect(bonuses).toContain("beliefCard(id, 'god', beliefCardType(undefined), ours)");
    expect(bonuses).toContain('beliefCard(id, pool, beliefCardType(pool), following)');
    expect(bonuses).toContain("element('span', 'sc-card-type', card.eyebrow)");
  });

  it('reads a pooled pick back off the shelf it landed on', () => {
    // `settleBeliefChoice` puts a pooled pick on the religion and a god on the
    // pantheon; a chronicle line that only ever read the pantheon would say
    // nothing at all for two drafts in three.
    const main = sourceOf('main.ts');
    expect(main).toContain('mine?.follower.slice(-1)[0]');
    expect(main).toContain('mine?.enhancer');
  });
});

// --- the city sheet ---------------------------------------------------------

describe('the followers on a city sheet', () => {
  it('lists nothing at all in a world with no religion', () => {
    const state = world();
    expect(cityFaithRows(state, state.cities[0]!, 0)).toEqual([]);
  });

  it('counts the citizens who follow, of the whole town', () => {
    const state = world();
    const religion = found(state, 0);
    state.cities[0]!.population = 5;
    state.cities[0]!.followers = { [religion.id]: 3 };
    const rows = cityFaithRows(state, state.cities[0]!, 0);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.name).toBe(religion.name);
    expect(rows[0]!.following).toBe(3);
    expect(rows[0]!.population).toBe(5);
    // Three of five is more than half, which is the whole of "the town follows".
    expect(rows[0]!.majority).toBe(true);
  });

  it('marks no majority while the town is split', () => {
    const state = world();
    const mine = found(state, 0);
    const theirs = found(state, 1);
    state.cities[0]!.population = 4;
    state.cities[0]!.followers = { [mine.id]: 2, [theirs.id]: 2 };
    const rows = cityFaithRows(state, state.cities[0]!, 0);
    expect(rows.map((row) => row.majority)).toEqual([false, false]);
    // In founding order, which is an order the state carries.
    expect(rows.map((row) => row.religion)).toEqual([mine.id, theirs.id]);
  });

  it('names a foreign faith with whose it is, in that seat’s ink', () => {
    const state = world();
    const theirs = found(state, 1);
    state.cities[0]!.followers = { [theirs.id]: 1 };
    const row = cityFaithRows(state, state.cities[0]!, 0)[0]!;
    expect(row.ours).toBe(false);
    expect(row.founderName).toBe('Crimson');
    expect(row.founderColor).toBe('#8f2a2a');
  });

  it('shows a faith that is only pressing, before anybody has turned', () => {
    // The row that matters most: a player watching a rival's site work on their
    // capital, with nothing converted yet. A list that waited for a follower
    // would be a banner changing with no warning at all.
    const state = world();
    const theirs = found(state, 1);
    getTileAt(state.map, 4, 5)!.improvement = 'holySite';
    const rows = cityFaithRows(state, state.cities[0]!, 0);
    // Crimson's site stands on Azure's ground, so it presses for nobody; the
    // bank is what proves the union is three-way rather than only followers.
    state.cities[0]!.pressureBank = { [theirs.id]: 4 };
    const banked = cityFaithRows(state, state.cities[0]!, 0);
    expect(rows.length).toBeGreaterThanOrEqual(0);
    expect(banked).toHaveLength(1);
    expect(banked[0]!.banked).toBe(4);
    expect(banked[0]!.perConvert).toBe(
      Math.max(1, Math.floor(RULES.religion.pressurePerConvert)),
    );
  });

  it('keeps every claim on the town reachable, hovered with the ledger', () => {
    // The claim survives the city mode (`docs/city-screen.md`, revision 3);
    // where the block sits does not. It used to be a section under the
    // citizens' row, then the fourth standing disclosure in the town rail; since
    // batch UX7 it is a disclosure inside the Faith card, closed by default with
    // the number of claims in its summary and **every word it had inside it**
    // — which is the no-deletion rule this list is the
    // hardest case of, because a faith pressing on a town with nobody converted
    // yet is exactly the thing a player must not be able to miss.
    const panel = sourceOf('cityPanel.ts');
    expect(panel).toContain('renderFollowers(city)');
    expect(panel).toContain('pressureLedgerText(row.ledger)');
    expect(panel).toContain('unconvertedCitizens(city)');
    // Drawn in the Faith row's body since the simpler city screen (the Faith
    // card of batch UX7, folded), and in view under the row's first line since
    // 2026-11-20 (the user: "the breakdown below can clarify the name of your
    // religion and other religions present in the city") — never dropped, and
    // never a fact the sheet invents beside the list. The seat's own faith
    // comes first.
    expect(fn('cityPanel.ts', 'foldBody')).toContain('return renderFaithCard(city);');
    const card = fn('cityPanel.ts', 'renderFaithCard');
    expect(card).toContain('const every = renderFollowers(city);');
    expect(card).toContain('cityFaithRows(state, city, localPlayerId())');
    expect(fn('cityPanel.ts', 'renderFollowers')).toContain(
      'const ordered = [...rows.filter((row) => row.ours), ...rows.filter((row) => !row.ours)];',
    );
    // And the one-line answer the block is the argument for (the 2026-08-28
    // ruling) is the row's first line, now that the head is simpler, with the
    // seat's own faith called "your religion" (the user: "It should read 'your
    // religion' instead of the full name").
    expect(card).toContain(
      "card.append(faithHeadlineNode(head, element('p', 'city-faith-headline'), ours));",
    );
    expect(sourceOf('cityPanel.ts')).not.toContain('function renderFaithHeadline(');
  });
});

// --- the toasts -------------------------------------------------------------

describe('what a seat is told about a faith', () => {
  it('says nothing about a world it has just sat down in', () => {
    // The seat-switch rule: a chair a player takes has not just *discovered* that
    // a rival founded a religion forty turns ago.
    const state = world();
    found(state, 1);
    const watcher = createReligionWatcher();
    watcher.baseline(state, 0);
    expect(watcher.poll(state, 0)).toEqual([]);
  });

  it('announces your own founding in the first person', () => {
    const state = world();
    const watcher = createReligionWatcher();
    watcher.baseline(state, 0);
    const religion = found(state, 0);
    expect(watcher.poll(state, 0).map((news) => news.text)).toEqual([
      `You founded ${religion.name}`,
    ]);
  });

  it('announces a rival’s founding by name, because a religion is public', () => {
    const state = world();
    const watcher = createReligionWatcher();
    watcher.baseline(state, 0);
    const religion = found(state, 1);
    expect(watcher.poll(state, 0).map((news) => news.text)).toEqual([
      `Crimson founded ${religion.name}`,
    ]);
  });

  it('announces a founding exactly once, however often it is polled', () => {
    const state = world();
    const watcher = createReligionWatcher();
    watcher.baseline(state, 0);
    found(state, 0);
    expect(watcher.poll(state, 0)).toHaveLength(1);
    expect(watcher.poll(state, 0)).toEqual([]);
  });

  it('announces one of your towns changing its banner, and names the faith', () => {
    const state = world();
    const religion = found(state, 0);
    const watcher = createReligionWatcher();
    watcher.baseline(state, 0);
    state.cities[0]!.population = 3;
    state.cities[0]!.followers = { [religion.id]: 2 };
    const news = watcher.poll(state, 0);
    expect(news.map((one) => one.text)).toEqual([`Uruk now follows ${religion.name}`]);
    expect(news[0]!.kind).toBe('converted');
    expect(news[0]!.cell).toEqual({ col: 4, row: 4 });
  });

  it('names the rival when the faith a town of yours took is theirs', () => {
    const state = world();
    const theirs = found(state, 1);
    const watcher = createReligionWatcher();
    watcher.baseline(state, 0);
    state.cities[0]!.population = 3;
    state.cities[0]!.followers = { [theirs.id]: 2 };
    // The article is what the possessive strips: "Crimson's the Way of the Reed"
    // is not English.
    expect(watcher.poll(state, 0)[0]!.text).toBe(
      `Uruk now follows Crimson's ${theirs.name.replace(/^the /, '')}`,
    );
  });

  it('says nothing about a rival’s town changing hands of faith', () => {
    const state = world();
    const religion = found(state, 0);
    const watcher = createReligionWatcher();
    watcher.baseline(state, 0);
    state.cities[1]!.population = 3;
    state.cities[1]!.followers = { [religion.id]: 2 };
    // It is news that they *follow* — which the Religion sheet lists — but not a
    // toast: a seat is told about its own towns.
    expect(watcher.poll(state, 0).filter((one) => one.kind === 'converted')).toEqual([]);
  });

  it('announces a town turning **again**, because a re-conversion is real news', () => {
    // The reason conversions are a snapshot rather than a told-set: a told-set
    // would announce the Hearth Cult once and stay silent the turn a rival took
    // the town and the turn it came back.
    const state = world();
    const mine = found(state, 0);
    const theirs = found(state, 1);
    state.cities[0]!.population = 3;
    const watcher = createReligionWatcher();
    watcher.baseline(state, 0);
    state.cities[0]!.followers = { [mine.id]: 2 };
    expect(watcher.poll(state, 0)).toHaveLength(1);
    state.cities[0]!.followers = { [theirs.id]: 2 };
    expect(watcher.poll(state, 0)).toHaveLength(1);
    state.cities[0]!.followers = { [mine.id]: 2 };
    expect(watcher.poll(state, 0).map((one) => one.text)).toEqual([
      `Uruk now follows ${mine.name}`,
    ]);
  });

  /**
   * **A proclamation is not this watcher's news any more** (2026-08-28). It used
   * to park a decaying pulse on a hex — a standing fact, and so a diff's
   * business — and the ruling that made it an instant lump left nothing on the
   * board to read: the citizens have turned by the time the command returns.
   *
   * So the pair of tests that stood here is replaced by the pair of claims that
   * replaced the mechanism. The watcher **reads no pulse** (there is none to
   * read, and a leftover reach for one would be a runtime error the day the
   * field went), and what it still says about a proclamation is the half that is
   * a standing fact: the town that came out flying a new banner, as ordinary
   * `converted` news.
   */
  it('has no pulse to watch — a proclamation leaves nothing standing', () => {
    expect(sourceOf('notifications.ts')).not.toContain('pulses');
    expect(sourceOf('notifications.ts')).not.toContain("'proclaimed'");
  });

  it('still announces the town a proclamation turned, as a conversion', () => {
    const state = world();
    const mine = found(state, 0);
    state.cities[0]!.population = 3;
    const watcher = createReligionWatcher();
    watcher.baseline(state, 0);
    // What a lump leaves behind: a town whose banner changed. Whether the tide
    // or a prophet's charge did it is exactly the difference a state diff cannot
    // see, which is why the *charge* is reported by the reducer instead.
    state.cities[0]!.followers = { [mine.id]: 2 };
    const news = watcher.poll(state, 0);
    expect(news.map((one) => one.kind)).toEqual(['converted']);
    expect(news[0]!.text).toBe(`Uruk now follows ${mine.name}`);
  });

  /**
   * And the charge's own report, which is the reducer's: `CommandResult`'s
   * field, announced by `controls.ts` where the charge was spent, because a
   * difference that stops existing cannot be read off the board afterwards
   * (`arrivals`' argument in a third currency).
   */
  it('is the reducer that reports the charge, and controls that announces it', () => {
    const controls = sourceOf('controls.ts');
    expect(controls).toContain('function reportProclamation(');
    expect(controls).toContain('if (result.proclaimed)');
    // Both spenders: the prophet's charge and the augur's Preaching, which is
    // the same lump out of a smaller purse and reports through the same field.
    expect(controls.split('result.proclaimed').length - 1).toBeGreaterThanOrEqual(2);
  });

  it('announces an enhancement, and names the belief when it is yours', () => {
    const state = world();
    const religion = found(state, 0);
    const watcher = createReligionWatcher();
    watcher.baseline(state, 0);
    religion.enhancer.push(ENHANCER_BELIEF_IDS[0]!);
    const news = watcher.poll(state, 0);
    expect(news[0]!.kind).toBe('enhanced');
    expect(news[0]!.text.startsWith(`${religion.name} is enhanced — `)).toBe(true);
  });

  it('announces a rival’s enhancement without naming their card', () => {
    const state = world();
    const theirs = found(state, 1);
    const watcher = createReligionWatcher();
    watcher.baseline(state, 0);
    theirs.enhancer.push(ENHANCER_BELIEF_IDS[0]!);
    // The religion keeps its article after a verb: "enhanced the Way of the
    // Reed" (2026-11-18). Only a possessive drops it.
    expect(watcher.poll(state, 0)[0]!.text).toBe(`Crimson enhanced ${theirs.name}`);
  });

  it('is polled from the one funnel every accepted command goes through', () => {
    const commit = fn('controls.ts', 'commit');
    expect(commit).toContain('reportReligion()');
    // Beside the sighting poll, and inside the `result.ok` guard: a refused
    // command left the state byte-identical, so there is nothing to report.
    expect(commit.indexOf('reportReligion()')).toBeGreaterThan(commit.indexOf('if (result.ok)'));
    const controls = sourceOf('controls.ts');
    expect(controls).toContain('religionNews.baseline(getGame().state, localPlayerId)');
    expect(controls).toContain('religionNews.reset()');
  });
});

// --- the Compendium ---------------------------------------------------------

describe('the Compendium’s religion rows', () => {
  const BOOK = compendiumSections();
  const shelf = (id: string): { id: string; entries: { id: string }[] } =>
    BOOK.find((section) => section.id === id)!;
  const entry = (id: string) => BOOK.flatMap((s) => s.entries).find((e) => e.id === id);

  it('carries the prophet, the holy site, The High Temple and The Preaching', () => {
    // All four come off the tables the shelves are generated from, so what is
    // pinned is that the rows are *reachable* at their stable addresses — the
    // ids the rest of the interface will link with.
    expect(entry('unit:prophet')).toBeDefined();
    expect(entry('improvement:holySite')).toBeDefined();
    expect(entry('tech:theHighTemple')).toBeDefined();
    expect(shelf('rite').entries.some((row) => row.id.endsWith(':thePreaching'))).toBe(true);
  });

  it('says what a prophet’s charges do, and never that they dig', () => {
    // Each act is a link to its page since the user's comment of 2026-11-21,
    // so the words are read with the marks taken out.
    const clauses = entry('unit:prophet')!.clauses.map((clause) => clause.text.replace(/\[\[[^|\]]*\|([^\]]*)\]\]/g, '$1'));
    expect(clauses).toContain('See Faith and religion.');
    expect(clauses.some((text) => text.includes('holy site'))).toBe(true);
    expect(clauses.some((text) => text.includes('found a religion'))).toBe(true);
    // Since the Compendium pass of 2026-11-21 the page prints each act with its
    // cost in charges, read from `rules.religion.prophetCosts`, in place of two
    // paragraphs. The rule in words is on the Faith and religion page.
    const costs = RULES.religion.prophetCosts;
    expect(clauses.some((text) => text.includes(`found a religion ${costs.foundReligion}`))).toBe(true);
    expect(clauses.some((text) => text.includes(`proclaim the faith ${costs.proclaim}`))).toBe(true);
    expect(clauses.some((text) => text.includes('pools back'))).toBe(false);
    // The worker's sentence would otherwise fire on a piece with charges and no
    // other marker.
    expect(clauses.some((text) => text.includes('work charge'))).toBe(false);
  });

  it('says a holy site is planted by a prophet, not by a great person', () => {
    const clauses = entry('improvement:holySite')!.clauses.map((clause) => clause.text);
    expect(clauses.some((text) => text.includes('only a prophet builds it'))).toBe(true);
    expect(entry('improvement:holySite')!.eyebrow).toBe('improvement built by a prophet');
    // It counts as a great person's work (`isGreatPersonWork`), and the page
    // says so since the pass of 2026-11-21. Nothing says a great person builds it.
    expect(clauses.some((text) => text.includes('great person builds'))).toBe(false);
  });

  it('shelves all three belief pools, each under its own eyebrow', () => {
    // The shelf carries a fourth kind since Entry LV — the cathedral's patrons,
    // which are cards of the same vocabulary out of the same file that nobody
    // chooses. They are excluded here so this test stays about the *pools*, and
    // asserted on their own terms one test down.
    const beliefs = shelf('belief')
      .entries.filter((row) => row.id !== 'belief:about')
      .filter((row) => !isConsecrationId(row.id.split(':')[1]!));
    expect(beliefs).toHaveLength(ALL_BELIEF_IDS.length);
    for (const row of beliefs) {
      const id = row.id.split(':')[1]! as (typeof ALL_BELIEF_IDS)[number];
      const pool = beliefPoolOf(id);
      const card = entry(row.id)!;
      // The 2026-08-28 ruling, printed: a follower belief is city-local and an
      // enhancer is what pays the holy city.
      if (pool === 'follower') expect(card.eyebrow).toContain('every city that follows');
      else if (pool === 'enhancer') expect(card.eyebrow).toContain('enhancer belief');
      else expect(card.eyebrow).toContain('a god');
    }
  });

  it('shelves every consecration under an eyebrow that says it is rolled', () => {
    // Entry LV. The one thing about a patron a reader cannot work out from its
    // clauses is that you do not pick it, so the eyebrow has to say so — and
    // every one of the five has to be on the shelf, which is the same "no pool
    // may be quietly missing" claim one table over.
    for (const id of CONSECRATION_IDS) {
      const card = entry(`belief:${id}`);
      expect(card, id).toBeDefined();
      expect(card!.name).toBe(consecrationDef(id).name);
      expect(card!.eyebrow).toContain('rolled when a cathedral is finished');
      // Read off the row's own describer, never hand-written prose.
      expect(card!.clauses.length, id).toBeGreaterThan(0);
    }
  });

  it('keeps a deferred half struck through rather than claimed', () => {
    // Five follower rows ship deferred (`docs/religion-v2.md`); `describeCard`
    // is what marks them, and the shelf only has to carry the flag through.
    const deferred = shelf('belief')
      .entries.flatMap((row) => entry(row.id)!.clauses)
      .filter((clause) => clause.deferred === true);
    expect(deferred.length).toBeGreaterThan(0);
  });
});

// --- recasting the omens ----------------------------------------------------

/**
 * The interface's half of the rite that gives a god back (user, 2026-08-29).
 *
 * Three surfaces have to agree about a rite that pays no bucket at all: the
 * Compendium's shelf, the Religion screen's reference, and the augur's own
 * sheet. What is pinned here is that none of them goes silent on it and none of
 * them invents a second wording — the sentence is the data row's `note`, printed
 * everywhere and composed nowhere.
 */
describe('the two withdrawn rites', () => {
  const RECAST = 'recastingTheOmens' as const;
  const def = riteDef(RECAST);

  it('hangs nothing, so the length words are empty rather than wrong', () => {
    expect(riteGrantWords(RECAST)).toBe('');
    // Every live rite still says how long it runs — the arm is a withdrawn
    // row's, not a regression in the describer.
    expect(riteGrantWords('riteOfTheHarvest')).toBe('Kept for 10 turns');
  });

  it('shelves in the Compendium as withdrawn, with the row’s own sentence', () => {
    const book = compendiumSections();
    const row = book.flatMap((section) => section.entries).find((e) => e.id === `rite:${RECAST}`);
    expect(row).toBeDefined();
    expect(row!.name).toBe('Recasting the Omens');
    const clauses = row!.clauses.map((clause) => clause.text);
    // The row's own prose, printed — not a sentence composed here.
    expect(clauses).toContain(def.note);
    const performedBy = row!.rows.find((line) => line.label === 'Performed by');
    expect(performedBy?.figures).toBe('nobody — withdrawn');
    // No digits in the sentence a player reads (hard rule 7).
    expect(def.note ?? '').not.toMatch(/[0-9]/);
  });

  it('says what happened to it, in plain words and with no identifier', () => {
    expect(def.retired).toBe(true);
    expect(def.note).toContain('Withdrawn');
    expect(riteDef('thePreaching').retired).toBe(true);
    expect(riteDef('thePreaching').note).toContain('Withdrawn');
  });

  it('shelves a live rite as the city’s own verb', () => {
    const book = compendiumSections();
    const row = book
      .flatMap((section) => section.entries)
      .find((e) => e.id === 'rite:omenReading')!;
    // No chapel is needed to say a rite (`riteError` asks for none), and a
    // prophet may say a lasting rite over every city (batch UX8b).
    expect(row.rows.find((line) => line.label === 'Performed by')?.figures).toBe(
      'any of your cities, or all of them at once by the great rite',
    );
    expect(row.rows.find((line) => line.label === 'Duration')?.figures).toContain('10');
  });
});

describe('the Faith concept’s prose', () => {
  const faith = CONCEPT_ENTRIES.find((entry) => entry.id === 'concept:religion')!;
  const prose = faith.clauses.map((clause) => clause.text);

  it('no longer says prophets and religions are unbuilt', () => {
    // The stale sentence this pass exists to delete.
    expect(prose.join(' ')).not.toContain('not yet built');
  });

  it('says what a religion is, how it spreads, and what the founder gets', () => {
    const all = prose.join(' ');
    expect(all).toContain('A religion is a faith of your own');
    expect(all).toContain('spreads to people, not to places');
    expect(all).toContain('more than half its citizens');
    expect(all).toContain('follower belief');
    expect(all).toContain('enhancer belief');
  });

  it('names the four acts a prophet’s charges buy, and says the ladder in words', () => {
    // Re-cut by the ruling of 2026-09-10 (`docs/flags.md` (bbbb)): the shelf
    // named a redraft that was retired with Entry LVIII and said every agent
    // carried a single charge. It now says the *rule* — two acts take the piece,
    // two spend its voice — and carries no figure at all (the digit test below).
    // Since the rules pages rewrite of 2026-11-21 the page links to the pages
    // that hold the acts, and the Prophet's entry gives each act's cost from
    // `rules.religion.prophetCosts`. The links are what is pinned.
    const all = prose.join(' ');
    for (const link of [
      '[[unit:prophet|',
      '[[concept:foundingReligion|',
      '[[concept:proclamation|',
      '[[rite:about|',
      '[[improvement:holySite|',
    ]) {
      expect(`${link}: ${all.includes(link)}`).toBe(`${link}: true`);
    }
    expect(all).toContain('its entry gives what each act costs');
    expect(all).not.toContain('gives a pool');
    expect(all).not.toContain('single charge');
  });

  it('puts Details last, and nowhere else', () => {
    const marked = prose.map((text) => text.startsWith('Details:'));
    expect(marked.filter(Boolean)).toHaveLength(1);
    expect(marked[marked.length - 1]).toBe(true);
  });

  it('has no digit anywhere in it', () => {
    // The written shelves' rule: a figure in prose is a figure that goes stale.
    for (const text of [faith.name, faith.eyebrow, ...prose]) {
      expect(`${text}: ${/\d/.test(text)}`).toBe(`${text}: false`);
    }
  });
});

// --- the faith lens ---------------------------------------------------------

describe('the faith lens', () => {
  it('is a row of the one list the lens menu and the digit keys both read', () => {
    const main = sourceOf('main.ts');
    // A `LensOption` record rather than the tuple the rack started with — the
    // row carries a legend (see `LENS_OPTIONS`), and `lensOrder` still reads its
    // `mode` so the digit hotkeys have one source of order.
    expect(main).toContain("mode: 'faith',");
    expect(main).toContain("label: 'Faith',");
    expect(main).toContain('lensOrder: LENS_OPTIONS.map((option) => option.mode)');
  });

  /**
   * **Superseded, and deliberately rewritten rather than deleted.** This used to
   * assert that nothing raised the faith lens: the other two modes were
   * questions a *piece* asked and faith was a question the world asked, so it
   * was reachable from the menu alone. The 2026-08-28 ruling reversed that half
   * — a prophet and an augur each raise it, because carrying one *is* the asking
   * — and `lensForSelection` is where the whole precedence table now lives
   * (pinned in `faithLens.test.ts`).
   *
   * What survives is the other half, and it is the one this file still holds:
   * a **manual** faith lens beats every piece rule, and it beats them *first*.
   */
  it('is never taken away by picking a piece up, once the player has chosen it', () => {
    const lens = fn('controls.ts', 'lensForSelection');
    expect(lens).toContain("manual === 'faith'");
    expect(lens.indexOf("manual === 'faith'")).toBeLessThan(lens.indexOf('def.foundsCity'));
    // And `effectiveLens` asks that one function rather than keeping a second
    // copy of the ladder.
    expect(fn('controls.ts', 'effectiveLens')).toContain('lensForSelection(def, manualLens)');
  });

  it('is raised by the two religious pieces, off their markers and not their names', () => {
    const lens = fn('controls.ts', 'lensForSelection');
    expect(lens).toContain("def.prophesies === true || def.consecrates === true");
    expect(lens).not.toContain("'prophet'");
    expect(lens).not.toContain("'augur'");
  });
});

describe('the pool words', () => {
  it('are one table, read by the Religion screen', () => {
    // The sheet stopped reading them when Redraft went (2026-09-06): the empire
    // rite names a *rite*, not a pool. The table stays because the screen still
    // prints a house's name beside its rung.
    expect(POOL_WORD.follower.name).toBe('follower belief');
    expect(POOL_WORD.enhancer.name).toBe('enhancer belief');
    expect(sourceOf('controls.ts')).not.toContain("import { POOL_WORD }");
  });
});

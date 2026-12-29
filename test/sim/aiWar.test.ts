import { useCardEffectFixtures } from './cardEffectFixtures';
useCardEffectFixtures({theHearthFire: {name: 'First Rites', type: 'wildcard', effects: [{kind: 'pays', where: 'city', faith: 2}]}});
/**
 * **War & diplomacy, phase three: the bot's half.**
 *
 * `aiBot.test.ts` pins the contract (every command accepted, the same board
 * always the same command), `aiDecision.test.ts` the arithmetic (a score is the
 * fold of its terms) and `aiPersona.test.ts` the brain-v1 opinions. This file
 * pins what the seat now does about *other seats*, and each claim is asked of
 * the pure function that holds it rather than of a played game, because a played
 * game can only demonstrate any of them statistically:
 *
 *   · **the warscore** — six labelled lines, folding to their own total, and
 *     mirror-imaged between the two empires;
 *   · **the declaration** — a ratio against a bar, a town in reach, a strike
 *     force to send and a road to send it down (§13.1), and a truce the *rules*
 *     refuse through;
 *   · **the peace** — sue below the floor, sign a fair paper, press on above the
 *     ceiling;
 *   · **the bargain** — accept a duplicate-for-lacking swap, decline what costs
 *     more than it brings, and offer one when there is one to offer;
 *   · **the opening book, the escort and the puppet** — the three rulings that
 *     are not appraisals at all;
 *   · **the three tactics** of the military brain (ruled 2026-09-04) — a hurt
 *     piece mends, a spearman holds for a bowman that has not shot, and a bowman
 *     steps behind our line. Each is one arranged board and one assertion, and
 *     each is crude v1 by the ruling's own leave;
 *   · **the campaign** (W1, §13.2–5) — a seat at war gathers at a muster short
 *     of the walls whatever its temperament, pushes when the strike force
 *     stands, takes a blow on a town at the siege exchange its own appetite
 *     would refuse, walks its workers out of enemy fields, and builds the army
 *     the campaign wants. The arranged half lives here; the played half is the
 *     slow tier's two-seat war.
 *
 * The other two thirds of that batch — the sighted levy and the unit mix — are
 * appraisals rather than orders and live in `aiAppraisal.test.ts`.
 *
 * Every command this file expects is also put to the simulation's own gate, so a
 * test that passed while the reducer would have refused the command is a test
 * that cannot pass.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { typedChiefdomInThisBlock } from './chiefdomHelpers';

import {
  botSitting,
  chooseProduction,
  nextBotDecision,
  puppetProduction,
  valueContext,
} from '../../src/ai/bot';
import { aiConfigFor, aiConfigForPuppet, aiTuning, withAiTuning } from '../../src/ai/aiConfig';
import {
  answerPeaceOffer,
  armyStrength,
  diplomacyDecision,
  explainDeclaration,
  explainWarScore,
} from '../../src/ai/diplomacy';
import { musteredNear } from '../../src/ai/campaign';
import { type BotCandidate, type BotDecision, type ValueTerm, foldTerms } from '../../src/ai/decision';
import { explainBuildingRow } from '../../src/ai/value';
import { hasResource, foundCityAt, refreshCityDerived, resourceCopies } from '../../src/sim/cities';
import { applyCommand } from '../../src/sim/commands';
import { declareWarError, proposeDealAt } from '../../src/sim/diplomacy';
import { type GameMap, type Tile, createMap, getTileAt, tileIndex } from '../../src/sim/map';
import type { TerrainId } from '../../src/sim/terrainData';
import {
  type City,
  type GameState,
  type Player,
  createUnit,
  playerById,
  bumpRevision,
} from '../../src/sim/state';
import { buildingDef } from '../../src/sim/buildingData';
import { EXPLORED, isVisibleTo, recomputeAllVisibility, resetVisibility } from '../../src/sim/visibility';
import { unitDef } from '../../src/sim/unitData';
import { cityBaseStrength, cityMaxHp, previewCombat, previewCombatRisk } from '../../src/sim/combat';
import { buildingCityHp, buildingCityStat, foldBuildingCityStat } from '../../src/sim/buildingEffects';
import { wrappedDistance, tileHex } from '../../src/sim/map';
import { type DoctrineId, slotLayout } from '../../src/sim/statecraftData';
import { chairMisfitRefusal } from '../../src/sim/statecraft';
import { closeWar, openWar, setPeaceOffer } from '../../src/sim/wars';
import { lossTurnsCounted, pruneWarLosses, recordWarLoss } from '../../src/sim/warLosses';
import { readWarExchange } from '../../src/ai/warLedger';
import { newGame } from './newGameHelpers';
import { typeRowsByOldOffice } from './statecraftHelpers';

// --- the bench --------------------------------------------------------------

/**
 * A blank state on flat grassland with three seats at the table — `deals.test.ts`'
 * bench, and for its reason: every claim below is about *one decision on a board
 * somebody arranged*, and a generated map would arrange it differently every
 * time the mapgen is tuned.
 */
function bench(
  seats = 2,
  { width = 20, height = 12, terrain = 'grassland', barbarians = false }: { width?: number; height?: number; terrain?: TerrainId; barbarians?: boolean } = {},
): GameState {
  const colors = ['#a00', '#00a', '#0a0', '#aa0'];
  const state = newGame({
    barbarians,
    seed: 11,
    sizeName: 'duel',
    players: Array.from({ length: seats }, (_unused, index) => ({
      name: ['Ada', 'Bors', 'Cyra', 'Dima'][index]!,
      color: colors[index]!,
    })),
  });
  state.map = createMap({ width, height, terrain });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(width * height).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  return state;
}

function at(map: GameMap, col: number, row: number): Tile {
  const tile = getTileAt(map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

function seat(state: GameState, playerId: number): Player {
  const player = playerById(state, playerId);
  if (!player) throw new Error(`no seat ${playerId}`);
  return player;
}

/**
 * A seat's record of every unit gained (`Player.unitsGained`), which the
 * warscore's losses proxy reads since batch BP2. It read `unitsBuilt` before,
 * which counts only settlers and workers in a real game.
 */
function gained(state: GameState, playerId: number): NonNullable<Player['unitsGained']> {
  const player = seat(state, playerId);
  return (player.unitsGained ??= {});
}

/** A seat's own diplomatic decision, asked directly. */
function abroad(state: GameState, playerId: number) {
  const player = seat(state, playerId);
  return diplomacyDecision(state, player, valueContext(state, player));
}

/**
 * Every label of the declaration's own table, flattened — including the rows a
 * clause removed, which is the whole reason `explainDeclaration` is a function
 * of its own (§13.1: a target refused shows *why*).
 */
function declareTable(state: GameState, playerId: number): string {
  const player = seat(state, playerId);
  const { rows } = explainDeclaration(state, player, valueContext(state, player));
  const walk = (terms: readonly ValueTerm[]): string =>
    terms
      .map((term) => (term.parts === undefined ? term.label : `${term.label} | ${walk(term.parts)}`))
      .join(' | ');
  return rows.map((row) => `${row.label}: ${row.rejected ?? ''} ${walk(row.terms)}`).join(' || ');
}

/** Soldiers for a seat, on one hex. */
function raise(state: GameState, playerId: number, count: number, col: number, row: number): void {
  for (let index = 0; index < count; index++) {
    createUnit(state, playerId, 'warrior', col + index, row);
    // The record of units gained that the warscore's losses proxy reads.
    // Raised here because these pieces were conjured rather than built.
    const record = gained(state, playerId);
    record.warrior = (record.warrior ?? 0) + 1;
  }
}

/**
 * A seat with a worked luxury seam — `deals.test.ts`' `giveLuxury`, written
 * straight onto the tile: how a seam comes to be improved is
 * `improvements.test.ts`' subject, not this one's.
 */
function giveLuxury(
  state: GameState,
  city: City,
  col: number,
  row: number,
  id: 'silk' | 'wine' | 'spices',
): void {
  const tile = at(state.map, col, row);
  tile.resource = id;
  tile.improvement = 'plantation';
  state.tileOwner[tileIndex(state.map, col, row)] = city.id;
}

// --- 1. the warscore --------------------------------------------------------

describe('the warscore', () => {
  it('folds to its own total, and reads the same war backwards', () => {
    const state = bench();
    const mine = foundCityAt(state, 0, at(state.map, 4, 5));
    const theirs = foundCityAt(state, 1, at(state.map, 14, 5));
    expect(mine.id).not.toBe(theirs.id);
    openWar(state, 0, 1);
    raise(state, 0, 4, 5, 5);
    raise(state, 1, 1, 13, 5);
    // Seat 1 has raised three soldiers it no longer has: a losing war.
    gained(state, 1).warrior = 4;

    const ai = aiConfigFor(undefined);
    const ours = explainWarScore(state, seat(state, 0), seat(state, 1), ai);
    const theirsRead = explainWarScore(state, seat(state, 1), seat(state, 0), ai);
    // Rule: a score is the fold of its terms, exactly.
    expect(foldTerms(ours.terms)).toBe(ours.total);
    expect(foldTerms(theirsRead.terms)).toBe(theirsRead.total);
    // Six lines and no more, the doc's whole specification.
    expect(ours.terms).toHaveLength(6);
    // The same war from the other side is the same number negated.
    expect(theirsRead.total).toBeCloseTo(-ours.total, 9);
    expect(ours.total).toBeGreaterThan(0);
  });

  it('reads the standing army the way the user asked for it', () => {
    const state = bench();
    raise(state, 0, 3, 5, 5);
    const strength = unitDef('warrior').combatStrength * 3;
    expect(armyStrength(state, 0)).toBe(strength);
    // A civilian is not an army.
    createUnit(state, 0, 'settler', 6, 6);
    expect(armyStrength(state, 0)).toBe(strength);
  });
});

// --- 2. the declaration -----------------------------------------------------

describe('declaring a war', () => {
  /** A warmonger with an army, a neighbour with one warrior, towns in reach. */
  function facing(persona?: string): GameState {
    const state = bench();
    foundCityAt(state, 0, at(state.map, 4, 5));
    foundCityAt(state, 1, at(state.map, 12, 5));
    // Three to one: over a warmonger's bar, under a peaceful seat's.
    raise(state, 0, 3, 5, 5);
    raise(state, 1, 1, 11, 5);
    if (persona !== undefined) seat(state, 0).persona = persona;
    return state;
  }

  /**
   * The same board with a **strike force** on it (§13.1): five warriors and,
   * unless the caller says otherwise, a bow among them.
   *
   * Five rather than three because the force clause counts pieces *beyond* the
   * garrisons — one town owes one — so four spare is the bar `war.strikeForce`
   * sets, and it is the number every test below is arranged around. A ratio of
   * five over one also clears the balanced seat's own bar, which is what makes
   * the two claims separable: the force is the only thing standing between this
   * board and a declaration.
   */
  function withForce(persona?: string, { bow = true } = {}): GameState {
    const state = bench();
    foundCityAt(state, 0, at(state.map, 4, 5));
    foundCityAt(state, 1, at(state.map, 12, 5));
    raise(state, 0, 5, 5, 5);
    if (bow) {
      createUnit(state, 0, 'archer', 5, 6);
      gained(state, 0).archer = (gained(state, 0).archer ?? 0) + 1;
    }
    raise(state, 1, 1, 11, 5);
    if (persona !== undefined) seat(state, 0).persona = persona;
    return state;
  }

  /** Every label in a term tree, so a nested appraisal's lines are readable. */
  function labelsOf(terms: readonly { label: string; parts?: readonly unknown[] }[]): string {
    return terms
      .map((term) =>
        term.parts === undefined
          ? term.label
          : `${term.label} | ${labelsOf(term.parts as never)}`,
      )
      .join(' | ');
  }

  it('still declares on a seat whose capital follows its faith while it holds Canossa', () => {
    // The board on which the test below declares.
    const state = withForce('warmonger');
    expect(abroad(state, 0)?.command.type).toBe('declareWar');
    const mine = state.cities.find((city) => city.ownerId === 0)!;
    const theirs = state.cities.find((city) => city.ownerId === 1)!;
    at(state.map, mine.col, mine.row).improvement = 'holySite' as never;
    state.religions.push({
      id: 0,
      founderId: 0,
      name: 'The Testament',
      pantheon: [],
      follower: [],
      enhancer: [],
      foundedTurn: state.turn,
      holySite: { col: mine.col, row: mine.row },
    } as never);
    mine.followers = { 0: mine.population };
    theirs.followers = { 0: theirs.population };
    seat(state, 0).statecraft.doctrines.push('canossa' as never);
    bumpRevision(state);

    // The Doctrine bars the empire that follows, and its holder may still declare.
    expect(declareWarError(state, 1, 0)).toContain('Canossa');
    expect(declareWarError(state, 0, 1)).toBeNull();
    expect(abroad(state, 0)?.command.type).toBe('declareWar');
  });

  it('does not declare on a seat holding Canossa when its own capital follows that seat’s faith', () => {
    const state = withForce('warmonger');
    const mine = state.cities.find((city) => city.ownerId === 0)!;
    const theirs = state.cities.find((city) => city.ownerId === 1)!;
    at(state.map, theirs.col, theirs.row).improvement = 'holySite' as never;
    state.religions.push({
      id: 0,
      founderId: 1,
      name: 'The Testament',
      pantheon: [],
      follower: [],
      enhancer: [],
      foundedTurn: state.turn,
      holySite: { col: theirs.col, row: theirs.row },
    } as never);
    mine.followers = { 0: mine.population };
    theirs.followers = { 0: theirs.population };
    seat(state, 1).statecraft.doctrines.push('canossa' as never);
    bumpRevision(state);

    const decision = abroad(state, 0);
    expect(decision === null || decision.command.type !== 'declareWar').toBe(true);
    const sentence = declareWarError(state, 0, 1)!;
    expect(sentence).toContain('Canossa');
    expect(declareTable(state, 0)).toContain(sentence);
    expect(sentence).toContain('your capital follows their religion');
  });

  it('declares on the seat it out-arms, and prints the ratio, the bar, the town, the force and the road', () => {
    const state = withForce('warmonger');
    const decision = abroad(state, 0);
    expect(decision?.kind).toBe('war');
    expect(decision?.command.type).toBe('declareWar');
    expect(decision?.command).toMatchObject({ type: 'declareWar', playerId: 0, targetId: 1 });
    // The five things the ruling asks to see — the first three from section 8,
    // the last two from §13.1.
    const chosen = decision!.candidates.find((row) => row.chosen)!;
    const labels = labelsOf(chosen.terms);
    expect(labels).toMatch(/strength against their/);
    expect(labels).toMatch(/appetite for a fight/);
    expect(labels).toMatch(/stands \d+ hexes from one of our towns/);
    expect(labels).toMatch(/the bar is/);
    expect(labels).toMatch(/spare of the garrisons/);
    expect(labels).toMatch(/has a road to .*, \d+ steps of it/);
    expect(foldTerms(chosen.terms)).toBe(chosen.score);
    // And the reducer takes it.
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  /**
   * **§13.1, the clause the ratio could not say.** The user's finding
   * (2026-09-07): a balanced seat declared on an unarmed neighbour because five
   * against one is a ratio of five, and then sent nobody. Five warriors clear
   * the balanced bar of 4.5 on both boards below; the only difference is
   * whether anything in the force can open a town.
   */
  it('will not declare with a force that has nothing to open a town with', () => {
    const state = withForce(undefined, { bow: false });
    const decision = abroad(state, 0);
    expect(decision === null || decision.command.type !== 'declareWar').toBe(true);
    // And it says so rather than simply going quiet: "no war declared" is
    // otherwise an absence a reader of the feed cannot tell from a seat that
    // never looked.
    const rows = declareTable(state, 0);
    expect(rows).toMatch(/none of them shoots or lays siege/);
  });

  it('declares once something that shoots stands with the force', () => {
    const state = withForce();
    const decision = abroad(state, 0);
    expect(decision?.command).toMatchObject({ type: 'declareWar', playerId: 0, targetId: 1 });
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('will not declare on a town nothing of its own can walk to', () => {
    // The road clause (§13.1). Two straits of ocean, because the map is a
    // cylinder and one strait is a door held open the other way round — with
    // both, the two empires are on separate islands. The target is still well
    // inside `war.reachRadius`: the reach is a distance, not a route, which is
    // exactly the gap this clause closes.
    const state = bench(2, { width: 30, height: 12 });
    for (let row = 0; row < state.map.height; row++) {
      for (const col of [12, 13, 28, 29]) at(state.map, col, row).terrain = 'ocean';
    }
    foundCityAt(state, 0, at(state.map, 9, 5));
    foundCityAt(state, 1, at(state.map, 20, 5));
    raise(state, 0, 5, 5, 5);
    createUnit(state, 0, 'archer', 5, 6);
    raise(state, 1, 1, 19, 5);
    const decision = abroad(state, 0);
    expect(decision === null || decision.command.type !== 'declareWar').toBe(true);
    const table = declareTable(state, 0);
    // The ratio and the reach both clear; the road is the only thing refusing.
    expect(table).toMatch(/stands \d+ hexes from one of our towns/);
    expect(table).toMatch(/nothing of ours has a road to/);
  });

  it('leaves a peaceful seat at peace on the same board', () => {
    // The balanced seat's bar is `declareThresholdPeaceful`, which six warriors
    // against one does not clear — and tall and zealot put it out of reach
    // entirely, which is the ruling.
    for (const persona of [undefined, 'tall', 'zealot'] as const) {
      const state = facing(persona);
      const decision = abroad(state, 0);
      expect({ persona, declared: decision?.command.type === 'declareWar' }).toEqual({
        persona,
        declared: false,
      });
    }
  });

  it('never declares through a truce, and says so in the rules’ own words', () => {
    const state = facing('warmonger');
    openWar(state, 0, 1);
    closeWar(state, 0, 1);
    const decision = abroad(state, 0);
    // With a truce standing there is nothing to declare and nothing to sue for.
    expect(decision?.command.type).not.toBe('declareWar');
  });

  it('will not declare on somebody it cannot reach', () => {
    // A map wide enough that the far city is outside `war.reachRadius` of every
    // piece this seat has — the clause the ruling asked for.
    const state = bench(2, { width: 60, height: 30 });
    foundCityAt(state, 0, at(state.map, 2, 2));
    foundCityAt(state, 1, at(state.map, 30, 28));
    raise(state, 0, 8, 3, 2);
    raise(state, 1, 1, 29, 28);
    seat(state, 0).persona = 'warmonger';
    const decision = abroad(state, 0);
    expect(decision === null || decision.command.type !== 'declareWar').toBe(true);
  });

  // --- the four clauses of 2026-09-15, `docs/flags.md` (nnnnn) ---------------

  /**
   * **The ratio counts what could march.** Ten warriors in five towns is an
   * empire of ten warriors and an expedition of five, and the roster's reading
   * could not say the difference — the user's own diagnosis, one system on from
   * the strike force's.
   */
  it('refuses on the fielded ratio a war the whole roster would have declared', () => {
    const state = bench();
    for (const col of [2, 4, 6, 8, 10]) foundCityAt(state, 0, at(state.map, col, 2));
    foundCityAt(state, 1, at(state.map, 14, 5));
    raise(state, 0, 10, 4, 5);
    createUnit(state, 0, 'archer', 4, 6);
    gained(state, 0).archer = 1;
    raise(state, 1, 2, 13, 5);
    // The roster says five to one, which is over the balanced bar of 4.5.
    expect(armyStrength(state, 0) / armyStrength(state, 1)).toBeGreaterThan(4.5);
    const decision = abroad(state, 0);
    expect(decision === null || decision.command.type !== 'declareWar').toBe(true);
    // And the table says what it counted: the garrisons are off the top.
    expect(declareTable(state, 0)).toMatch(/marching strength against their/);
  });

  it('declares on the same board once the garrisons are not owed', () => {
    // The other half, and the only difference is the towns: one town owes one
    // garrison, so nine of the ten march and the fielded ratio clears the bar.
    const state = bench();
    foundCityAt(state, 0, at(state.map, 2, 2));
    foundCityAt(state, 1, at(state.map, 14, 5));
    raise(state, 0, 10, 4, 5);
    createUnit(state, 0, 'archer', 4, 6);
    gained(state, 0).archer = 1;
    raise(state, 1, 2, 13, 5);
    const decision = abroad(state, 0);
    expect(decision?.command).toMatchObject({ type: 'declareWar', playerId: 0, targetId: 1 });
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  /**
   * **No second war while one runs**, unless the advantage clears the higher
   * bar. The board is the warmonger's own declaring board; the only thing added
   * is a war it is already in.
   */
  it('asks a higher bar for a second war, and prints the raised bar', () => {
    const state = bench(3);
    foundCityAt(state, 0, at(state.map, 4, 5));
    foundCityAt(state, 1, at(state.map, 12, 5));
    foundCityAt(state, 2, at(state.map, 4, 9));
    raise(state, 0, 5, 5, 5);
    createUnit(state, 0, 'archer', 5, 6);
    gained(state, 0).archer = 1;
    // Their armies are big enough that the score lands between the two bars.
    raise(state, 1, 4, 11, 5);
    raise(state, 2, 4, 5, 9);
    seat(state, 0).persona = 'warmonger';
    const open = abroad(state, 0);
    expect(open?.command.type).toBe('declareWar');
    openWar(state, 0, 2);
    const second = abroad(state, 0);
    expect(second === null || second.command.type !== 'declareWar').toBe(true);
    expect(declareTable(state, 0)).toMatch(/raised for the war already on/);
  });

  /**
   * **The dogpile**: a target two empires are already fighting reads as the
   * army it raised, not as the one it has left — so its other wars buy this
   * seat nothing.
   */
  it('does not read a target’s other wars as weakness', () => {
    const state = bench(4);
    foundCityAt(state, 0, at(state.map, 4, 5));
    foundCityAt(state, 1, at(state.map, 12, 5));
    raise(state, 0, 5, 5, 5);
    createUnit(state, 0, 'archer', 5, 6);
    gained(state, 0).archer = 1;
    raise(state, 1, 1, 11, 5);
    seat(state, 0).persona = 'warmonger';
    // One warrior standing, twelve raised: the two wars already on took the rest.
    gained(state, 1).warrior = 12;
    openWar(state, 1, 2);
    openWar(state, 1, 3);
    const decision = abroad(state, 0);
    expect(decision === null || decision.command.type !== 'declareWar').toBe(true);
    expect(declareTable(state, 0)).toMatch(/the army they raised, since two empires are already at them/);
  });

  /**
   * **The cost of the war**: a town nobody could open refuses the declaration
   * however good the ratio is, and the row says the odds it read.
   */
  it('refuses a war on a town the force could not open, and prints the odds', () => {
    const state = withForce('warmonger');
    const theirs = state.cities.find((city) => city.ownerId === 1)!;
    // Walls the expedition cannot pay for: the same buildings `planCombat`
    // reads, so the bot is weighing the town the rules would make it fight.
    for (const id of ['palisade', 'stoneWalls', 'castle'] as const) {
      if (!theirs.buildings.includes(id)) theirs.buildings.push(id);
    }
    refreshCityDerived(state, theirs);
    expect(foldBuildingCityStat(buildingCityStat(theirs, 'defense'))).toBeGreaterThan(0);
    // The walls are in the sentence, and the odds are the fold of the three
    // readings the clause is made of.
    expect(declareTable(state, 0)).toMatch(/of walls and ground, over \d+ steps of road: odds of/);
    // And the bar is a bar: asked for odds this force cannot have, the same
    // board declares nothing. `withAiTuning` is the arena's own seam, which is
    // what makes this a claim about the clause rather than about one map.
    withAiTuning({ war: { expeditionOdds: 99 } }, () => {
      const decision = abroad(state, 0);
      expect(decision === null || decision.command.type !== 'declareWar').toBe(true);
      expect(declareTable(state, 0)).toMatch(/against the 99 an expedition wants/);
    });
    // Untuned, the force is worth these walls and the war is declared.
    expect(abroad(state, 0)?.command).toMatchObject({ type: 'declareWar', targetId: 1 });
  });
});

// --- 3. the peace -----------------------------------------------------------

describe('suing for peace, and signing one', () => {
  /** A war seat 0 is losing badly: their army four times ours, ours all dead. */
  function losing(): GameState {
    const state = bench();
    foundCityAt(state, 0, at(state.map, 4, 5));
    foundCityAt(state, 1, at(state.map, 12, 5));
    openWar(state, 0, 1);
    raise(state, 1, 8, 11, 5);
    // Ours were raised and are gone: the losses proxy.
    gained(state, 0).warrior = 6;
    raise(state, 0, 1, 5, 5);
    return state;
  }

  it('puts a peace on the table when the war reads under its floor', () => {
    const state = losing();
    const decision = abroad(state, 0);
    expect(decision?.kind).toBe('war');
    expect(decision?.command).toMatchObject({ type: 'proposePeace', playerId: 0, targetId: 1 });
    expect(decision?.summary).toMatch(/Sues the Bors for peace/);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('brings coin with it when the war is lost badly enough', () => {
    const state = losing();
    seat(state, 0).gold = 400;
    bumpRevision(state);
    // Deepen the rout past `war.tributeFloor`.
    gained(state, 0).warrior = 20;
    raise(state, 1, 10, 11, 6);
    const decision = abroad(state, 0);
    const command = decision!.command as { type: string; give?: { gold?: number } };
    expect(command.type).toBe('proposePeace');
    expect(command.give?.gold).toBeGreaterThan(0);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('signs a white peace the other seat has put up', () => {
    const state = losing();
    setPeaceOffer(state, 1, 0, true);
    const decision = abroad(state, 0);
    expect(decision?.command).toMatchObject({ type: 'proposePeace', playerId: 0, targetId: 1 });
    expect(decision?.summary).toMatch(/Signs the peace/);
    // The signing row is the one whose score is not the warscore alone — it is
    // the war plus what the paper moves — so it is the one most likely to be
    // described beside its arithmetic rather than folded from it.
    for (const row of decision!.candidates) {
      expect({ row: row.label, fold: foldTerms(row.terms) }).toEqual({ row: row.label, fold: row.score });
    }
    // And its signature is the second one, so the war closes inside that
    // command (§12) rather than at the turn's end: there is no row left.
    const signed = applyCommand(state, decision!.command);
    expect(signed.ok).toBe(true);
    expect(signed.ok && signed.peaces).toHaveLength(1);
    expect(state.wars.find((row) => row.a === 0 && row.b === 1)).toBeUndefined();
  });

  // --- the exchange (2026-09-15, the addendum) ------------------------------

  /** An even war, with losses recorded separately for each opponent. */
  function evenWar(persona?: string, seats = 2): GameState {
    const state = bench(seats);
    foundCityAt(state, 0, at(state.map, 4, 5));
    foundCityAt(state, 1, at(state.map, 12, 5));
    openWar(state, 0, 1);
    raise(state, 0, 4, 5, 5);
    raise(state, 1, 4, 11, 5);
    if (persona !== undefined) seat(state, 0).persona = persona;
    return state;
  }

  it('sues once the war has cost it more than it has taken and the army is gone', () => {
    const state = evenWar();
    // Nine pieces lost to their one: the warscore is nowhere near the floor —
    // `soldiersLost` reads `unitsGained` against the pieces standing, and every
    // piece raised here still stands — so the exchange is the only thing that
    // could be speaking.
    seat(state, 0).unitsLost += 9;
    for (let i = 0; i < 9; i++) recordWarLoss(state, 0, 1, 'unit');
    seat(state, 0).unitsKilled += 1;
    for (let i = 0; i < 1; i++) recordWarLoss(state, 1, 0, 'unit');
    expect(explainWarScore(state, seat(state, 0), seat(state, 1), aiConfigFor(undefined)).total).
      toBeGreaterThan(aiConfigFor(undefined).war.sueFloor);
    const decision = abroad(state, 0);
    expect(decision?.command).toMatchObject({ type: 'proposePeace', playerId: 0, targetId: 1 });
    expect(decision!.summary).toMatch(/since turn .*we lost 9 units to .*they lost 1 to us/);
    expect(decision!.summary).toMatch(/no longer clears the bar this seat declares at/);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('fights on when the same losses are matched by kills', () => {
    // The other side of the ratio, and the only difference is what it killed.
    const state = evenWar();
    seat(state, 0).unitsLost += 9;
    for (let i = 0; i < 9; i++) recordWarLoss(state, 0, 1, 'unit');
    seat(state, 0).unitsKilled += 9;
    for (let i = 0; i < 9; i++) recordWarLoss(state, 1, 0, 'unit');
    const decision = abroad(state, 0);
    expect(decision === null || decision.command.type !== 'proposePeace').toBe(true);
  });

  it('sends the envoy home while the exchange is running its way', () => {
    // A warmonger that has killed nine for two and still out-arms them: the
    // paper on the table is fair and it is refused anyway, which is the
    // ruling's *"declines peace while it is winning the exchange"*.
    const state = evenWar('warmonger');
    raise(state, 0, 8, 5, 6);
    seat(state, 0).unitsKilled += 9;
    for (let i = 0; i < 9; i++) recordWarLoss(state, 1, 0, 'unit');
    seat(state, 0).unitsLost += 2;
    for (let i = 0; i < 2; i++) recordWarLoss(state, 0, 1, 'unit');
    setPeaceOffer(state, 1, 0, true);
    bumpRevision(state);
    const answer = answerPeaceOffer(state, seat(state, 0), seat(state, 1), valueContext(state, seat(state, 0)));
    expect(answer?.command).toMatchObject({ type: 'declinePeace', playerId: 0, targetId: 1 });
    expect(answer!.summary).toMatch(/this war is going its way/);
    expect(applyCommand(state, answer!.command).ok).toBe(true);
  });

  it('signs the same paper once the exchange has turned', () => {
    // The mirror: the same seat, the same offer, the losses the other way about.
    const state = evenWar('warmonger');
    seat(state, 0).unitsKilled += 1;
    for (let i = 0; i < 1; i++) recordWarLoss(state, 1, 0, 'unit');
    seat(state, 0).unitsLost += 9;
    for (let i = 0; i < 9; i++) recordWarLoss(state, 0, 1, 'unit');
    setPeaceOffer(state, 1, 0, true);
    bumpRevision(state);
    const answer = answerPeaceOffer(state, seat(state, 0), seat(state, 1), valueContext(state, seat(state, 0)));
    expect(answer?.command).toMatchObject({ type: 'proposePeace', playerId: 0, targetId: 1 });
    for (const row of answer!.candidates) {
      expect({ row: row.label, fold: foldTerms(row.terms) }).toEqual({ row: row.label, fold: row.score });
    }
    expect(applyCommand(state, answer!.command).ok).toBe(true);
  });

  it('does not accept peace with a strong army because a barbarian killed a unit', () => {
    const state = evenWar('warmonger', 3);
    raise(state, 0, 8, 5, 6);
    seat(state, 2).barbarian = true;
    seat(state, 0).unitsLost += 1;
    recordWarLoss(state, 0, 2, 'unit');
    setPeaceOffer(state, 1, 0, true);
    bumpRevision(state);
    const answer = answerPeaceOffer(state, seat(state, 0), seat(state, 1), valueContext(state, seat(state, 0)));
    expect(readWarExchange(state, seat(state, 0), seat(state, 1))?.lost).toBe(0);
    expect(answer?.command.type).toBe('declinePeace');
    expect(applyCommand(state, answer!.command).ok).toBe(true);
  });

  it("does not charge a second war's losses to the opponent offering peace", () => {
    const state = evenWar('warmonger', 3);
    raise(state, 0, 8, 5, 6);
    openWar(state, 0, 2);
    seat(state, 0).unitsLost += 1;
    recordWarLoss(state, 0, 2, 'unit');
    setPeaceOffer(state, 1, 0, true);
    bumpRevision(state);
    const answer = answerPeaceOffer(state, seat(state, 0), seat(state, 1), valueContext(state, seat(state, 0)));
    expect(readWarExchange(state, seat(state, 0), seat(state, 1))?.lost).toBe(0);
    expect(answer?.command.type).toBe('declinePeace');
    expect(applyCommand(state, answer!.command).ok).toBe(true);
  });

  it('names the loss override when it signs peace despite a high war score', () => {
    const state = evenWar('warmonger');
    raise(state, 0, 8, 5, 6);
    // A real share of the army (`war.bleedShare`): one soldier lost is not one.
    for (let lost = 0; lost < 4; lost++) recordWarLoss(state, 0, 1, 'unit');
    setPeaceOffer(state, 1, 0, true);
    bumpRevision(state);
    const ctx = valueContext(state, seat(state, 0));
    expect(explainWarScore(state, seat(state, 0), seat(state, 1), ctx.ai).total).toBeGreaterThan(ctx.ai.war.acceptCeiling);
    const answer = answerPeaceOffer(state, seat(state, 0), seat(state, 1), ctx);
    expect(answer?.command.type).toBe('proposePeace');
    expect(answer?.summary).toContain('recent losses to this opponent exceed the peace threshold');
    expect(answer?.summary).not.toContain('at or below');
    expect(abroad(state, 0)?.summary).toBe(answer?.summary);
    expect(applyCommand(state, answer!.command).ok).toBe(true);
  });

  it('presses on rather than signing while it is winning', () => {
    const state = bench();
    foundCityAt(state, 0, at(state.map, 4, 5));
    foundCityAt(state, 1, at(state.map, 12, 5));
    openWar(state, 0, 1);
    raise(state, 0, 12, 5, 5);
    gained(state, 1).warrior = 9;
    raise(state, 1, 1, 11, 5);
    setPeaceOffer(state, 1, 0, true);
    seat(state, 0).persona = 'warmonger';
    const decision = abroad(state, 0);
    // Nothing to say: it is over the ceiling it would sign at, and its own
    // score is nowhere near the floor it sues at.
    expect(decision === null || decision.command.type !== 'proposePeace').toBe(true);
  });
});

describe('opponent-specific recent war losses', () => {
  it("counts only this opponent's unit and town losses and changes no state", () => {
    const state = bench(3);
    openWar(state, 0, 1);
    openWar(state, 0, 2);
    recordWarLoss(state, 0, 1, 'unit');
    recordWarLoss(state, 0, 2, 'unit');
    recordWarLoss(state, 0, 2, 'town');
    recordWarLoss(state, 1, 0, 'unit');
    recordWarLoss(state, 1, 0, 'unit');
    recordWarLoss(state, 1, 0, 'town');
    recordWarLoss(state, 2, 0, 'town');
    const before = JSON.stringify(state);
    const reading = readWarExchange(state, seat(state, 0), seat(state, 1));
    expect(reading).toEqual({ lost: 1, killed: 2, won: 1, given: 0, since: state.turn });
    expect(readWarExchange(state, seat(state, 1), seat(state, 0))).toEqual({ lost: 2, killed: 1, won: 0, given: 1, since: state.turn });
    const copy: GameState = structuredClone(state);
    expect(readWarExchange(copy, seat(copy, 0), seat(copy, 1))).toEqual(reading);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('excludes losses before a new declaration even when records remain', () => {
    const state = bench();
    openWar(state, 0, 1);
    recordWarLoss(state, 0, 1, 'unit');
    recordWarLoss(state, 1, 0, 'town');
    closeWar(state, 0, 1);
    expect(readWarExchange(state, seat(state, 0), seat(state, 1))).toBeNull();
    state.turn++;
    openWar(state, 0, 1);
    expect(readWarExchange(state, seat(state, 0), seat(state, 1))).toEqual({ lost: 0, killed: 0, won: 0, given: 0, since: state.turn });
    recordWarLoss(state, 0, 1, 'town');
    expect(readWarExchange(state, seat(state, 0), seat(state, 1))?.given).toBe(1);
  });

  it('uses the retained window and gives the same result before and after pruning', () => {
    const state = bench();
    openWar(state, 0, 1);
    const first = state.turn;
    recordWarLoss(state, 0, 1, 'unit');
    state.turn++;
    recordWarLoss(state, 0, 1, 'town');
    state.turn = first + lossTurnsCounted();
    recordWarLoss(state, 1, 0, 'unit');
    const expected = { lost: 0, killed: 1, won: 0, given: 1, since: first + 1 };
    expect(readWarExchange(state, seat(state, 0), seat(state, 1))).toEqual(expected);
    pruneWarLosses(state);
    expect(readWarExchange(state, seat(state, 0), seat(state, 1))).toEqual(expected);
  });
});

// --- 4. bargains ------------------------------------------------------------

describe('bargains', () => {
  /** Seat 0 with two silk seams, seat 1 with a wine seam. */
  function traders(): GameState {
    const state = bench();
    const mine = foundCityAt(state, 0, at(state.map, 4, 5));
    const theirs = foundCityAt(state, 1, at(state.map, 14, 5));
    giveLuxury(state, mine, 4, 6, 'silk');
    giveLuxury(state, mine, 5, 6, 'silk');
    giveLuxury(state, theirs, 14, 6, 'wine');
    giveLuxury(state, theirs, 15, 6, 'wine');
    return state;
  }

  it('offers a duplicate for a kind it lacks', () => {
    const state = traders();
    expect(resourceCopies(state, 0, 'silk')).toBe(2);
    expect(hasResource(state, 0, 'wine')).toBe(false);
    const decision = abroad(state, 0);
    expect(decision?.kind).toBe('deal');
    expect(decision?.command).toMatchObject({
      type: 'proposeDeal',
      playerId: 0,
      targetId: 1,
      give: { luxuries: ['silk'] },
      take: { luxuries: ['wine'] },
    });
    const chosen = decision!.candidates.find((row) => row.chosen)!;
    expect(foldTerms(chosen.terms)).toBe(chosen.score);
    // The first copy adds happiness, while the spare copy keeps a resale value.
    expect(chosen.score).toBeGreaterThan(0);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('signs the same swap when it is put the other way round', () => {
    const state = traders();
    proposeDealAt(state, 1, 0, { luxuries: ['wine'] }, { luxuries: ['silk'] });
    const decision = abroad(state, 0);
    expect(decision?.kind).toBe('deal');
    expect(decision?.command.type).toBe('acceptDeal');
    expect(applyCommand(state, decision!.command).ok).toBe(true);
    expect(hasResource(state, 0, 'wine')).toBe(true);
  });

  it('sends back a paper that costs more than it brings', () => {
    const state = traders();
    // Our only wine for their nothing — and we do not even hold wine.
    proposeDealAt(state, 1, 0, {}, { luxuries: ['silk'] });
    const decision = abroad(state, 0);
    expect(decision?.command).toMatchObject({ type: 'declineDeal', playerId: 0 });
    expect(decision?.summary).toMatch(/Sends the Bors' bargain back/);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('takes coin for a duplicate at the baseline, and refuses it under', () => {
    const ai = aiConfigFor(undefined);
    for (const [gold, expected] of [
      [ai.war.luxuryGoldBaseline, 'acceptDeal'],
      [1, 'declineDeal'],
    ] as const) {
      const state = traders();
      seat(state, 1).gold = 5000;
      bumpRevision(state);
      proposeDealAt(state, 1, 0, { gold }, { luxuries: ['silk'] });
      const decision = abroad(state, 0);
      expect({ gold, verb: decision?.command.type }).toEqual({ gold, verb: expected });
    }
  });

  it('never offers a second paper to the same seat — the reducer’s own throttle', () => {
    const state = traders();
    const first = abroad(state, 0);
    expect(applyCommand(state, first!.command).ok).toBe(true);
    const second = abroad(state, 0);
    expect(second === null || second.command.type !== 'proposeDeal').toBe(true);
  });
});

// --- 5. the opening book and the escort -------------------------------------

describe('the opening book', () => {
  it('hard-codes the first build of a town whose empire has no ranging piece', () => {
    // **Rewritten in batch X13** (`docs/flags.md` (sss)). This used to play four
    // turns of a real duel and assert the first build was a scout — which it
    // was, but *not because the book fired*: every seat starts with a scout
    // (`rules.startingUnits`), so the book's third clause declines by design,
    // and what the case was actually measuring was the scored table with the
    // Warrior row struck out of it by `garrisonWorth`'s old null. The book is
    // now asked the question it answers, on a bench where the empire really has
    // no ranger, and the played opening is pinned in `aiGarrison.test.ts` where
    // the audit's ruling put it.
    const state = bench(1);
    const city = foundCityAt(state, 0, at(state.map, 5, 5));
    city.population = 4;
    refreshCityDerived(state, city);
    recomputeAllVisibility(state);
    const item = chooseProduction(state, seat(state, 0), city);
    expect(item).not.toBeNull();
    expect(item!.kind).toBe('unit');
    expect(unitDef(item!.id as never).ignoresTerrainCost).toBe(true);
    // And it does not fire twice: a ranger already owned spends the opening.
    createUnit(state, 0, item!.id as never, city.col, city.row);
    city.queue = [];
    const second = chooseProduction(state, seat(state, 0), city);
    expect(second).not.toBeNull();
    expect(unitDef(second!.id as never).ignoresTerrainCost ?? false).toBe(false);
  });

  it('is a ruling rather than a weight — the second town is scored like any other', () => {
    const state = bench();
    const capital = foundCityAt(state, 0, at(state.map, 4, 5));
    const second = foundCityAt(state, 0, at(state.map, 8, 5));
    seat(state, 0).unitsBuilt.warrior = 1;
    const item = chooseProduction(state, seat(state, 0), second);
    expect(item).not.toBeNull();
    // Nothing about the second town is the book's business; the capital's
    // opening is spent (something has been built).
    expect(chooseProduction(state, seat(state, 0), capital)).not.toBeNull();
  });
});

describe('the settler escort', () => {
  it('founds where it stands rather than march past a raider unescorted', () => {
    // Poor ground, so the ordinary "this scores over the minimum" clause is not
    // what answers: the settler would otherwise walk, and the escort rule is
    // exactly the thing that stops it.
    const state = bench(2, { terrain: 'desert' });
    const settler = createUnit(state, 0, 'settler', 6, 6);
    // An enemy column two hexes off, and nothing of ours beside the settler.
    // At war, because a rival at peace can do nothing to a settler at all —
    // which is the clause `escortReading` asks `atWar` for.
    openWar(state, 0, 1);
    const raider = createUnit(state, 1, 'warrior', 8, 6);
    expect(raider.ownerId).toBe(1);
    const decision = nextBotDecision(state, 0);
    expect(decision?.command).toMatchObject({
      type: 'foundCity',
      playerId: 0,
      settlerUnitId: settler.id,
    });
    expect(decision?.summary).toMatch(/nothing of ours walking with it/);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('will not walk to a site something hostile is camped beside', () => {
    // The half that actually saves settlers: the danger is almost never where
    // the piece is standing, it is at the empty site nobody has taken *because*
    // the wild is sitting in it.
    const state = bench(2);
    // The Settler can compare the dangerous destination with the safe alternatives.
    state.visibility[0]!.fill(EXPLORED);
    const capital = foundCityAt(state, 0, at(state.map, 4, 5));
    // Beside its own town, so founding where it stands is refused and the piece
    // has to choose a site to walk to.
    const settler = createUnit(state, 0, 'settler', capital.col + 1, capital.row);
    openWar(state, 0, 1);
    createUnit(state, 1, 'warrior', 11, 5);

    const decision = nextBotDecision(state, 0);
    expect(decision?.command.type).toBe('moveUnit');
    const struck = decision!.candidates.filter((row) => row.rejected !== undefined);
    expect(struck.some((row) => row.rejected!.includes('nothing of ours is walking with this settler'))).toBe(
      true,
    );
    // And the hex it does pick is clear of the column.
    const target = (decision!.command as { target: { col: number; row: number } }).target;
    expect(Math.abs(target.col - 11) + Math.abs(target.row - 5)).toBeGreaterThan(0);
    expect(applyCommand(state, decision!.command).ok).toBe(true);

    // With a soldier of ours walking beside it — one that is *not* a garrison —
    // nothing is struck out at all.
    createUnit(state, 0, 'warrior', settler.col, settler.row + 1);
    const escortedDecision = nextBotDecision(state, 0);
    if (escortedDecision !== null && escortedDecision.command.type === 'moveUnit') {
      expect(
        escortedDecision.candidates.some((row) =>
          (row.rejected ?? '').includes('nothing of ours is walking with this settler'),
        ),
      ).toBe(false);
    }
  });

  it('marches the nearest free soldier to a settler walking alone', () => {
    // Since bot batch BP11 the soldier walks to a settler standing alone in the
    // field when it can reach its hex within `expansion.escortWaitTurns` turns
    // (a settler that marches walks on, so only a soldier that reaches it this
    // turn keeps up). The long chase from anywhere on the map is gone: a
    // soldier as fast as the settler never caught a settler that walked on.
    const state = bench(2);
    const city = foundCityAt(state, 0, at(state.map, 4, 5));
    // A garrison, so the town is held, and a spare piece to spend on the escort.
    createUnit(state, 0, 'warrior', city.col, city.row);
    const spare = createUnit(state, 0, 'warrior', 8, 7);
    const settler = createUnit(state, 0, 'settler', 10, 8);
    const decision = nextBotDecision(state, 0);
    // The first idle piece the blocker names may be either; ask the spare one
    // directly by putting the settler's own order out of reach.
    expect(decision).not.toBeNull();
    const orders = [decision!.command];
    for (let guard = 0; guard < 6 && orders.length < 4; guard++) {
      const next = nextBotDecision(state, 0);
      if (next === null) break;
      if (!applyCommand(state, next.command).ok) break;
      orders.push(next.command);
    }
    const escorted = orders.some(
      (command) =>
        command.type === 'moveUnit' &&
        command.unitId === spare.id &&
        command.target.col === settler.col &&
        command.target.row === settler.row,
    );
    expect(escorted).toBe(true);
  });
});

// --- 6. the puppet ----------------------------------------------------------

describe('a puppet builds, and what it will not build', () => {
  function puppeted(): { state: GameState; city: City } {
    const state = bench();
    // Something legal to build that is not a unit: with no technology at all a
    // town's whole building roster is closed, and the escape hatch below would
    // (rightly) hand the puppet the unrestricted list.
    seat(state, 0).techsResearched.push('stonecraft', 'earthenware');
    bumpRevision(state);
    foundCityAt(state, 0, at(state.map, 4, 5));
    const taken = foundCityAt(state, 0, at(state.map, 10, 5));
    taken.puppet = true;
    taken.captured = true;
    taken.population = 4;
    return { state, city: taken };
  }

  it('never raises a unit and never starts a wonder', () => {
    const { state, city } = puppeted();
    const item = puppetProduction(state, seat(state, 0), city);
    expect(item).not.toBeNull();
    expect(item!.kind).not.toBe('unit');
    if (item!.kind === 'building') expect(buildingDef(item!.id).wonder).not.toBe(true);
  });

  it('answers nothing about a town that is not a puppet', () => {
    const { state } = puppeted();
    const own = state.cities.find((town) => town.puppet !== true)!;
    expect(puppetProduction(state, seat(state, 0), own)).toBeNull();
  });

  it('leans the seat’s own appraisal toward coin rather than replacing it', () => {
    // The profile is folded over whichever persona the seat plays, so a
    // warmonger's puppet is still a warmonger's town — only richer.
    const plain = aiConfigFor('warmonger');
    const puppet = aiConfigForPuppet('warmonger');
    expect(puppet.weights.military).toBe(plain.weights.military);
    expect(puppet.weights.gold[0]!).toBeGreaterThan(plain.weights.gold[0]!);
  });

  it('is answered by the bot seat like any other town, so no blocker stands', () => {
    const { state, city } = puppeted();
    expect(nextBotDecision(state, 0)).not.toBeNull();
    // Drive the seat until the puppet has a queue; nothing may be refused.
    const subjects: string[] = [];
    for (let guard = 0; guard < 12; guard++) {
      if (city.queue.length > 0) break;
      const next = nextBotDecision(state, 0);
      if (next === null) break;
      subjects.push(next.subject);
      expect(applyCommand(state, next.command).ok).toBe(true);
    }
    expect(city.queue.length).toBeGreaterThan(0);
    expect(city.queue[0]!.kind).not.toBe('unit');
    // The feed says which town it is *and* that nobody chose it: the ruling
    // asks a puppet's production to be visible, and this is where it is visible.
    expect(subjects).toContain(`${city.name} (puppet)`);
  });
});

// --- 7. the drafting hand ---------------------------------------------------

describe('slotting is scored rather than first-fit', () => {
  // Built on the chiefdom's typed chairs before batch DS9 (`chiefdomHelpers.ts`).
  typedChiefdomInThisBlock();

  /**
   * **The two cards typed by their old offices** (batch C2): the rows are
   * unsorted in the game and would fit every chair, and the claim below is
   * about a typed card and a Wildcard card contending for one chair.
   */
  let restoreTypes: () => void = () => {};
  beforeAll(() => {
    restoreTypes = typeRowsByOldOffice();
  });
  afterAll(() => restoreTypes());

  /** A seat holding two cards, with the chiefdom's three offices open. */
  function holding(): GameState {
    const state = bench();
    const city = foundCityAt(state, 0, at(state.map, 4, 5));
    // Slotting is housekeeping — it blocks nothing, so it is only reached once
    // the things that *do* block are answered. Give the town a queue and the
    // empire a goal, and the next thing the seat wants is the card.
    city.queue = [{ kind: 'unit', id: 'warrior' }];
    seat(state, 0).researching = 'earthenware';
    const sc = seat(state, 0).statecraft;
    // A wildcard card and a military one: the chiefdom opens one office of each
    // kind plus an economic, so the two cards contend for the wildcard.
    sc.orders = [
      'theHearthFire',
      'dominionBloodedSpears',
    ];
    return state;
  }

  it('spends the office fewest cards fit, and prints the contention', () => {
    const state = holding();
    // The beeline re-aims itself first (housekeeping's own order); the card is
    // the next thing this seat wants.
    let decision = nextBotDecision(state, 0);
    for (let guard = 0; guard < 4 && decision !== null && decision.command.type !== 'slotOrder'; guard++) {
      expect(applyCommand(state, decision.command).ok).toBe(true);
      decision = nextBotDecision(state, 0);
    }
    expect(decision?.command.type).toBe('slotOrder');
    const command = decision!.command as { cardId: string; slotIndex: number };
    // `bloodedSpears` is military and fits two offices (military, wildcard);
    // `firstRites` is a wildcard card and fits only the wildcard. The military
    // office is the one nothing else can use, so it is filled first. (The
    // decks rework had made every chair universal; batch C2 brought the typed
    // chairs back, and with them this claim.)
    expect(command.cardId).toBe('dominionBloodedSpears');
    expect(slotLayout(seat(state, 0).statecraft.government)[command.slotIndex]).toBe('military');
    const chosen = decision!.candidates.find((row) => row.chosen)!;
    expect(chosen.terms.some((term) => term.label.includes('would also fit'))).toBe(true);
    expect(foldTerms(chosen.terms)).toBe(chosen.score);
    // The chosen row is the best-scoring one, which is what makes the table
    // readable: a reader sorting by score sees the same answer the bot took.
    const scored = decision!.candidates.filter((row) => row.rejected === undefined);
    expect(Math.max(...scored.map((row) => row.score))).toBe(chosen.score);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('prices the chairs its Doctrines add or close, not only the charter’s own', () => {
    // War Chief lays out 5 chairs, The Council of Ten adds 2 and Scutage closes 1.
    for (const [doctrine, chairs] of [
      [null, 5],
      ['theCouncilOfTen', 7],
      ['scutage', 4],
    ] as const) {
      const state = holding();
      const sc = seat(state, 0).statecraft;
      if (doctrine !== null) sc.doctrines.push(doctrine as DoctrineId);
      sc.pendingGovernment = { tier: 1, options: ['warChief'] };
      bumpRevision(state);
      const decision = nextBotDecision(state, 0);
      expect(decision?.command.type, String(doctrine)).toBe('adoptGovernment');
      const row = decision!.candidates[0]!;
      const offices = row.terms.filter((term) => /^a \w+ office/.test(term.label));
      expect(offices, String(doctrine)).toHaveLength(chairs);
      expect(foldTerms(row.terms), String(doctrine)).toBe(row.score);
    }
  });

  it('compares a charter’s faces instead of taking the first', () => {
    const state = holding();
    const sc = seat(state, 0).statecraft;
    // Two faces with different layouts: War Chief opens two military chairs
    // and the Council of Elders one (batch C2's mixes). The empire holds a
    // military card.
    sc.pendingGovernment = { tier: 1, options: ['councilOfElders', 'warChief'] };
    const decision = nextBotDecision(state, 0);
    expect(decision?.command.type).toBe('adoptGovernment');
    expect(decision!.candidates).toHaveLength(2);
    for (const row of decision!.candidates) {
      expect(foldTerms(row.terms)).toBe(row.score);
      expect(row.terms.some((term) => /^a \w+ office/.test(term.label))).toBe(true);
    }
    const chosen = decision!.candidates.find((row) => row.chosen)!;
    expect(Math.max(...decision!.candidates.map((row) => row.score))).toBe(chosen.score);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('never offers a Wildcard card a typed office', () => {
    // Batch C2: the bots seat by type, and the slotting arm's gate is the
    // reducer's (`slotOrderError`), so a typed office is on the table only as
    // a refused row carrying the reducer's sentence.
    const state = holding();
    seat(state, 0).statecraft.orders = ['theHearthFire'];
    let decision = nextBotDecision(state, 0);
    for (let guard = 0; guard < 4 && decision !== null && decision.command.type !== 'slotOrder'; guard++) {
      expect(applyCommand(state, decision.command).ok).toBe(true);
      decision = nextBotDecision(state, 0);
    }
    expect(decision?.command.type).toBe('slotOrder');
    const command = decision!.command as { cardId: string; slotIndex: number };
    const layout = slotLayout(seat(state, 0).statecraft.government);
    expect(command.cardId).toBe('theHearthFire');
    expect(layout[command.slotIndex]).toBe('wildcard');
    layout.forEach((type, index) => {
      if (type === 'wildcard') return;
      const row = decision!.candidates.find((one) => one.label.startsWith(`First Rites → slot ${index + 1} `));
      expect(row, `slot ${index + 1}`).toBeDefined();
      expect(row!.rejected).toBe(chairMisfitRefusal('theHearthFire', index, type));
    });
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('prices a charter’s offices by the fit rule', () => {
    // Batch C2: a face is worth what the held cards would pay from inside its
    // chairs, and a Wildcard card is priced into a Wildcard office only.
    const state = holding();
    const sc = seat(state, 0).statecraft;
    sc.orders = ['theHearthFire'];
    sc.pendingGovernment = { tier: 1, options: ['warChief'] };
    const decision = nextBotDecision(state, 0);
    expect(decision?.command.type).toBe('adoptGovernment');
    const offices = decision!.candidates[0]!.terms.filter((term) => /^a \w+ office/.test(term.label));
    // War Chief's five offices: four typed ones nothing held fits, and the
    // Wildcard one, which First Rites would fill.
    expect(offices).toHaveLength(5);
    expect(offices.filter((part) => part.label.includes('nothing held that fits it'))).toHaveLength(4);
    expect(offices.filter((part) => part.label.includes('First Rites')).map((part) => part.label)).toEqual([
      'a wildcard office, which First Rites would fill',
    ]);
  });
});

// --- 8. the three tactics ---------------------------------------------------

/**
 * **The military brain's unit-order half** (ruled 2026-09-04).
 *
 * Every board here is one seat at war with another, because that is the cheapest
 * way to put a *hostile* piece on a bench that seats no barbarians: `atWar` is
 * the one predicate the bot reads, and the wild and a declared enemy answer it
 * the same way. Every piece but the one under test is fortified, so it is not
 * idle (`unitAwaitsOrders`) and the blocker names the piece the claim is about.
 */
describe('the original policy combat tactics', () => {
  /**
   * A seat, a held town far from the action, and a war with the neighbour.
   *
   * The treasury is set above `solvency.arrearsTreasury` and below the spending
   * threshold on purpose: an empire in arrears stops paying wages before it does
   * anything else (`disbandCommand`, ahead of every blocker) and a rich one buys
   * a soldier, and neither is what these boards are about.
   */
  function front(barbarians = false): { state: GameState; city: City } {
    const state = bench(2, { barbarians });
    const city = foundCityAt(state, 0, at(state.map, 2, 2));
    const garrison = createUnit(state, 0, 'warrior', city.col, city.row);
    garrison.fortified = true;
    seat(state, 0).gold = 120;
    bumpRevision(state);
    openWar(state, 0, 1);
    return { state, city };
  }

  /** The seat's decisions, driven until one is an order to this piece. */
  function orderFor(state: GameState, playerId: number, unitId: number, budget = 8): BotDecision | null {
    for (let guard = 0; guard < budget; guard++) {
      // Preserve coverage of the control policy's own settings and explanations.
      const decision = withAiTuning({ ...aiTuning(), tactics: { enabled: 0 } }, () => nextBotDecision(state, playerId));
      if (decision === null) return null;
      if ((decision.command as { unitId?: number }).unitId === unitId) return decision;
      if (!applyCommand(state, decision.command).ok) return null;
    }
    return null;
  }

  /** Every label in a decision's term trees, flattened. `aiAppraisal.test.ts`' reader. */
  function labels(decision: BotDecision): string {
    const walk = (terms: readonly ValueTerm[]): string =>
      terms
        .map((term) => (term.parts === undefined ? term.label : `${term.label} | ${walk(term.parts)}`))
        .join(' | ');
    return decision.candidates.map((row) => `${row.label}: ${walk(row.terms)}`).join(' || ');
  }

  /** Hexes between a hex and a town. */
  function hexesHome(state: GameState, at: { col: number; row: number }, city: City): number {
    return wrappedDistance(
      state.map,
      tileHex(getTileAt(state.map, at.col, at.row)!),
      tileHex(getTileAt(state.map, city.col, city.row)!),
    );
  }

  // --- (a) heal when weak ---------------------------------------------------

  /**
   * A hurt spearman of ours on our own ground with an enemy column next door,
   * and the enemy's health as the one thing that changes between the two claims.
   */
  function wounded(enemyHp: number, ourHp = 30): { state: GameState; piece: ReturnType<typeof createUnit> } {
    const { state, city } = front();
    // Our own ground: the heal arm asks the tile's owner, and a piece bleeding
    // in a rival's fields is deliberately left to go on fighting (crude v1).
    state.tileOwner[tileIndex(state.map, 5, 5)] = city.id;
    // A spearman against a warrior, so the exchange is favourable on its own
    // merits: what is under test is the *preference* not to take it, and a blow
    // the bot would have declined anyway would prove nothing.
    const piece = createUnit(state, 0, 'spearman', 5, 5);
    piece.hp = ourHp;
    const enemy = createUnit(state, 1, 'warrior', 6, 5);
    enemy.hp = enemyHp;
    recomputeAllVisibility(state);
    return { state, piece };
  }

  it('digs in and mends rather than trading blows at thirty hit points', () => {
    const { state, piece } = wounded(100);
    // The blow is there and it is even favourable — the arm is a *preference*,
    // and this is what it prefers.
    const blow = previewCombat(state, piece.id, { col: 6, row: 5 });
    expect(blow.ok && blow.damageToDefender > blow.damageToAttacker).toBe(true);
    const decision = orderFor(state, 0, piece.id);
    expect(decision?.command.type).toBe('fortify');
    expect(labels(decision!)).toMatch(/30 of 100 hit points, and this seat rests below/);
    for (const row of decision!.candidates) expect(foldTerms(row.terms)).toBe(row.score);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('swings anyway when the blow would finish it', () => {
    // The ruling's own exception, and the only thing different about the board
    // is the defender's health.
    const { state, piece } = wounded(1);
    const decision = orderFor(state, 0, piece.id);
    expect(decision?.command).toMatchObject({ type: 'attack', target: { col: 6, row: 5 } });
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  /**
   * **And the other half of it** (ruled 2026-09-15, `docs/flags.md` (nnnnn)): the
   * piece that is too hurt to be swinging and is standing in somebody else's
   * fields walks home rather than pressing. The arm above deliberately left this
   * case alone ("a piece hurt deep in a rival's fields does not retreat"), and it
   * is the half the user watched being fed into a line one soldier at a time.
   */
  it('walks a hurt piece home out of enemy fields rather than pressing', () => {
    const { state, city } = front();
    // Their ground, not ours: the only difference from the board above.
    state.tileOwner[tileIndex(state.map, 8, 5)] = state.cities[0]!.id;
    const theirs = foundCityAt(state, 1, at(state.map, 9, 5));
    state.tileOwner[tileIndex(state.map, 8, 5)] = theirs.id;
    const piece = createUnit(state, 0, 'spearman', 8, 5);
    piece.hp = 20;
    recomputeAllVisibility(state);
    bumpRevision(state);
    const decision = orderFor(state, 0, piece.id);
    expect(decision?.command).toMatchObject({ type: 'moveUnit', unitId: piece.id });
    // Home is the town or a hex beside it — the garrison is standing in the
    // middle of it, and the stacking cap is the rules' answer, not this arm's.
    const target = (decision!.command as { target: { col: number; row: number } }).target;
    expect(hexesHome(state, target, city)).toBeLessThanOrEqual(1);
    expect(decision!.summary).toMatch(/Too hurt to be out here/);
    expect(labels(decision!)).toMatch(/hit points, and this seat pulls a piece out below/);
    for (const row of decision!.candidates) {
      if (row.rejected !== undefined) continue;
      expect(foldTerms(row.terms)).toBe(row.score);
    }
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('keeps the same hurt piece in the field when the blow would finish something', () => {
    // The ruling's own exception, made once for both halves: `decisiveBlowAt` is
    // the reading the rest arm and the fall-back share.
    const { state } = front();
    const theirs = foundCityAt(state, 1, at(state.map, 9, 5));
    state.tileOwner[tileIndex(state.map, 8, 5)] = theirs.id;
    const piece = createUnit(state, 0, 'spearman', 8, 5);
    piece.hp = 20;
    const prey = createUnit(state, 1, 'warrior', 8, 4);
    prey.hp = 1;
    recomputeAllVisibility(state);
    bumpRevision(state);
    const decision = orderFor(state, 0, piece.id);
    expect(decision?.command).toMatchObject({ type: 'attack', target: { col: 8, row: 4 } });
  });

  it('is a fraction of the piece’s own maximum, not a flat figure', () => {
    // Sixty of a hundred is over the knob, so the same board with a healthier
    // piece takes the exchange the wounded one declined.
    const { state, piece } = wounded(100, 60);
    const blow = previewCombat(state, piece.id, { col: 6, row: 5 });
    expect(blow.ok && blow.damageToDefender > blow.damageToAttacker).toBe(true);
    const decision = orderFor(state, 0, piece.id);
    expect(decision?.command).toMatchObject({ type: 'attack', target: { col: 6, row: 5 } });
  });

  // --- (b) ranged before melee ---------------------------------------------

  /**
   * A spearman and a bowman of ours, both able to hit the same enemy column.
   *
   * The spearman is created **first**, so it is the first idle piece on the
   * board and the blocker names it — the bowman is what it is deferring *to*,
   * and a bowman that had already been given its own order would not be.
   */
  function bothCanHit(): { state: GameState; spear: ReturnType<typeof createUnit> } {
    const { state } = front();
    const spear = createUnit(state, 0, 'spearman', 5, 5);
    createUnit(state, 0, 'archer', 4, 5);
    createUnit(state, 1, 'warrior', 6, 5);
    recomputeAllVisibility(state);
    return { state, spear };
  }

  it('holds the melee blow when a bowman of ours can take the same shot', () => {
    const { state, spear } = bothCanHit();
    // Both blows are legal and the melee exchange is a favourable one: the
    // deferral is the bot's opinion, not the rules', and not a blow it would
    // have declined anyway.
    const blow = previewCombat(state, spear.id, { col: 6, row: 5 });
    expect(blow.ok && blow.damageToDefender > blow.damageToAttacker).toBe(true);
    expect(previewCombat(state, state.units.find((unit) => unit.type === 'archer')!.id, { col: 6, row: 5 }).ok).toBe(true);
    const decision = orderFor(state, 0, spear.id);
    expect(decision).not.toBeNull();
    expect(decision!.command.type).not.toBe('attack');
    expect(labels(decision!)).toMatch(/can hit it and has not shot yet — the melee piece holds/);
    // The charge is printed on the candidate rather than swallowed, and the
    // candidate still folds to its own score.
    for (const row of decision!.candidates) expect(foldTerms(row.terms)).toBe(row.score);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('lets the Arena give a certain city capture priority over a nearby raider', () => {
    function opportunity(value: number, addRaider = true, target: 'warrior' | 'worker' = 'warrior') {
      return withAiTuning({ military: { cityCaptureValue: value } }, () => {
        const { state } = front(true);
        const city = foundCityAt(state, 1, at(state.map, 8, 5));
        city.hp = 1;
        const spear = createUnit(state, 0, 'spearman', 7, 5);
        const wild = state.players.find(p => p.barbarian)!;
        if (addRaider) createUnit(state, wild.id, target, 7, 4).hp = 1;
        recomputeAllVisibility(state);
        bumpRevision(state);
        const forecast = previewCombat(state, spear.id, { col: city.col, row: city.row });
        expect(forecast.ok && forecast.capturesCity).toBe(true);
        const decision = orderFor(state, 0, spear.id, 20);
        expect(decision?.command.type).toBe('attack');
        expect(applyCommand(state, decision!.command).ok).toBe(true);
        return { target: (decision!.command as { target: { col: number; row: number } }).target, owner: city.ownerId };
      });
    }
    expect(opportunity(0)).toEqual({ target: { col: 8, row: 5 }, owner: 0 });
    expect(opportunity(0, true, 'worker')).toEqual({ target: { col: 7, row: 4 }, owner: 1 });
    expect(opportunity(50, true, 'worker')).toEqual({ target: { col: 8, row: 5 }, owner: 0 });
    expect(opportunity(0, false)).toEqual({ target: { col: 8, row: 5 }, owner: 0 });
    expect(opportunity(50)).toEqual({ target: { col: 8, row: 5 }, owner: 0 });
  });

  it('can penalize a fatal counter when a safe alternative is available', () => {
    function choose(cost: number) {
      return withAiTuning({ military: {
        targetRemovalValue: 0, counterLossCost: cost, healBelowHealth: 0, withdrawBelowHealth: 0,
      } }, () => {
        const { state } = front();
        const spear = createUnit(state, 0, 'spearman', 5, 5);
        spear.hp = 5;
        const enemy = createUnit(state, 1, 'warrior', 5, 4);
        createUnit(state, 1, 'worker', 6, 5);
        recomputeAllVisibility(state);
        bumpRevision(state);
        const forecast = previewCombat(state, spear.id, enemy);
        expect(forecast.ok && forecast.damageToAttackerMax >= spear.hp).toBe(true);
        const decision = orderFor(state, 0, spear.id, 20)!;
        expect(applyCommand(state, decision.command).ok).toBe(true);
        return decision;
      });
    }
    expect(choose(0).command).toMatchObject({ type: 'attack', target: { col: 5, row: 4 } });
    expect(choose(100).command).toMatchObject({ type: 'attack', target: { col: 6, row: 5 } });
  });

  it('holds instead of taking a risky finishing attack or falling through to a campaign move', () => {
    withAiTuning({ military: { healBelowHealth: 0, withdrawBelowHealth: 0 } }, () => {
      const { state } = front();
      foundCityAt(state, 1, at(state.map, 9, 5));
      const piece = createUnit(state, 0, 'warrior', 5, 5);
      const target = createUnit(state, 1, 'warrior', 6, 5);
      piece.hp = 25;
      target.hp = 28;
      recomputeAllVisibility(state);
      bumpRevision(state);
      expect(previewCombat(state, piece.id, target)).toMatchObject({ ok: true, damageToAttackerMax: 24 });
      expect(previewCombatRisk(state, piece.id, target)).toMatchObject({ ok: true, damageToAttackerMax: 25 });
      const decision = orderFor(state, 0, piece.id, 20)!;
      expect(decision.command).toMatchObject({ type: 'fortify', unitId: piece.id });
      expect(decision.candidates.find(row => row.label === 'strike (6,5)')).toMatchObject({
        chosen: false, rejected: 'Holding has a better score.',
      });
      expect(decision.candidates.find(row => row.chosen)).toMatchObject({ label: 'keep position', score: 0 });
      for (const row of decision.candidates) expect(foldTerms(row.terms)).toBe(row.score);
      expect(applyCommand(state, decision.command).ok).toBe(true);
      expect([piece.col, piece.row]).toEqual([5, 5]);
      // The campaign asks fortified pieces again. A hold with no new command
      // must not drop through to its march after the first fortify succeeds.
      expect(orderFor(state, 0, piece.id, 20)?.command.type).not.toBe('moveUnit');
    });
  });

  it('does not cancel healing for an uncertain finishing attack with a lethal counter', () => {
    const { state, city } = front();
    const piece = createUnit(state, 0, 'warrior', 5, 5);
    const target = createUnit(state, 1, 'warrior', 6, 5);
    state.tileOwner[tileIndex(state.map, 5, 5)] = city.id;
    piece.hp = 25;
    target.hp = 28;
    recomputeAllVisibility(state);
    bumpRevision(state);
    const decision = orderFor(state, 0, piece.id, 20)!;
    expect(decision.command).toMatchObject({ type: 'fortify', unitId: piece.id });
    expect(decision.summary).toContain('mends');
    expect(applyCommand(state, decision.command).ok).toBe(true);
  });

  it('compares every shot and selects open ground over a defended target', () => {
    const { state } = front();
    const bow = createUnit(state, 0, 'archer', 5, 5);
    const defended = createUnit(state, 1, 'warrior', 5, 4);
    defended.fortified = true;
    at(state.map, 5, 4).feature = 'forest';
    const exposed = createUnit(state, 1, 'warrior', 6, 5);
    recomputeAllVisibility(state);
    bumpRevision(state);
    const first = previewCombat(state, bow.id, defended);
    const second = previewCombat(state, bow.id, exposed);
    expect(first.ok && second.ok && second.damageToDefender > first.damageToDefender).toBe(true);
    const decision = orderFor(state, 0, bow.id, 20);
    expect(decision?.command).toMatchObject({ type: 'attack', target: { col: 6, row: 5 } });
    expect(decision!.candidates.map(row => row.label)).toEqual(['strike (5,4)', 'strike (6,5)']);
    expect(decision!.candidates.filter(row => row.chosen)).toHaveLength(1);
    for (const row of decision!.candidates) expect(foldTerms(row.terms)).toBe(row.score);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('can finish a rival instead of taking the first available barbarian shot', () => {
    function choose(removal: number) {
      return withAiTuning({ military: { targetRemovalValue: removal } }, () => {
        const { state } = front(true);
        const bow = createUnit(state, 0, 'archer', 5, 5);
        const wild = state.players.find(player => player.barbarian)!;
        createUnit(state, wild.id, 'warrior', 5, 4);
        createUnit(state, 1, 'warrior', 6, 5).hp = 1;
        recomputeAllVisibility(state);
        bumpRevision(state);
        const decision = orderFor(state, 0, bow.id, 20)!;
        expect(decision.command.type).toBe('attack');
        expect(decision.candidates).toHaveLength(2);
        expect(applyCommand(state, decision.command).ok).toBe(true);
        return decision;
      });
    }
    expect(choose(50).command).toMatchObject({ target: { col: 6, row: 5 } });
    expect(choose(0).command).toMatchObject({ target: { col: 5, row: 4 } });
  });

  it('uses stable map order when two legal attacks have equal value', () => {
    const { state } = front();
    const bow = createUnit(state, 0, 'archer', 5, 5);
    createUnit(state, 1, 'warrior', 5, 4);
    createUnit(state, 1, 'warrior', 6, 5);
    recomputeAllVisibility(state);
    bumpRevision(state);
    const copy: GameState = structuredClone(state);
    const decision = orderFor(state, 0, bow.id, 20)!;
    expect(decision.candidates).toHaveLength(2);
    expect(decision.candidates[0]!.score).toBe(decision.candidates[1]!.score);
    expect(decision.command).toMatchObject({ type: 'attack', target: { col: 5, row: 4 } });
    expect(orderFor(copy, 0, bow.id, 20)?.command).toEqual(decision.command);
    expect(applyCommand(state, decision.command).ok).toBe(true);
  });

  it('uses the range granted by Mechanics when looking for a siege shot', () => {
    const { state } = front();
    const catapult = createUnit(state, 0, 'catapult', 5, 5);
    catapult.fortified = true;
    catapult.dugIn = 'awake';
    createUnit(state, 0, 'warrior', 6, 5).fortified = true;
    const enemy = createUnit(state, 1, 'warrior', 8, 5);
    recomputeAllVisibility(state);
    bumpRevision(state);
    expect(previewCombat(state, catapult.id, enemy).ok).toBe(false);
    seat(state, 0).techsResearched.push('mechanics');
    bumpRevision(state);
    expect(previewCombat(state, catapult.id, enemy).ok).toBe(true);
    const decision = orderFor(state, 0, catapult.id, 20);
    expect(decision?.command).toMatchObject({ type: 'attack', target: { col: 8, row: 5 } });
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('fires a fortified city archer at a barbarian without a camp or a war against a nation', () => {
    const state = bench(2, { barbarians: true });
    const city = foundCityAt(state, 0, at(state.map, 5, 5));
    seat(state, 0).gold = 120;
    const bow = createUnit(state, 0, 'archer', city.col, city.row);
    bow.fortified = true;
    bow.dugIn = 'awake';
    const wild = state.players.find(p => p.barbarian)!;
    const target = createUnit(state, wild.id, 'warrior', 7, 5);
    recomputeAllVisibility(state);
    bumpRevision(state);
    expect(state.camps).toHaveLength(0);
    expect(previewCombat(state, bow.id, target).ok).toBe(true);
    const decision = orderFor(state, 0, bow.id, 20);
    expect(decision?.command).toMatchObject({ type: 'attack', unitId: bow.id, target: { col: 7, row: 5 } });
    expect(decision!.summary).toContain('defensive position');
    for (const candidate of decision!.candidates) expect(foldTerms(candidate.terms)).toBe(candidate.score);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
    expect([bow.col, bow.row]).toEqual([city.col, city.row]);
    expect(bow.hasAttacked).toBe(true);
    expect(orderFor(state, 0, bow.id, 20)?.command.type).not.toBe('attack');
  });

  it('gives a fortified archer its legal shot before an idle melee unit acts', () => {
    const { state, spear } = bothCanHit();
    const bow = state.units.find(unit => unit.type === 'archer')!;
    bow.fortified = true;
    bow.dugIn = 'awake';
    // The seat spends its gold before its pieces move, and this is about the pieces:
    // enough for the wages, and too little to buy anything.
    seat(state, 0).gold = 40;
    bumpRevision(state);
    const decision = nextBotDecision(state, 0);
    expect(decision?.command).toMatchObject({ type: 'attack', unitId: bow.id });
    expect(spear.hasAttacked).not.toBe(true);
  });

  it('keeps a wounded fortified archer healing when no shot can finish the enemy', () => {
    const { state, city } = front(true);
    const bow = createUnit(state, 0, 'archer', city.col + 1, city.row);
    bow.fortified = true;
    bow.dugIn = 'awake';
    bow.hp = 10;
    const wild = state.players.find(p => p.barbarian)!;
    createUnit(state, wild.id, 'warrior', city.col + 2, city.row);
    recomputeAllVisibility(state);
    bumpRevision(state);
    expect(orderFor(state, 0, bow.id, 20)?.command.type).not.toBe('attack');
  });

  function defendedRaider() {
    const { state } = front(true);
    const spear = createUnit(state, 0, 'spearman', 5, 5);
    const bow = createUnit(state, 0, 'archer', 4, 5);
    bow.hasAttacked = true;
    bow.movesLeft = 0;
    const wild = state.players.find(player => player.barbarian)!;
    const target = createUnit(state, wild.id, 'warrior', 6, 5);
    recomputeAllVisibility(state);
    bumpRevision(state);
    return { state, spear, bow, target };
  }

  it('holds a melee screen after its archer fires when the configured exchange is too costly', () => {
    withAiTuning({ military: { screenHoldExchange: 2 } }, () => {
      const { state, spear, bow } = defendedRaider();
      const decision = orderFor(state, 0, spear.id, 20);
      expect(decision?.command.type).toBe('fortify');
      expect(decision?.summary).toContain('continue firing');
      expect(labels(decision!)).toContain('Protects');
      for (const candidate of decision!.candidates) expect(foldTerms(candidate.terms)).toBe(candidate.score);
      expect(applyCommand(state, decision!.command).ok).toBe(true);
      expect([spear.col, spear.row]).toEqual([5, 5]);
      expect(bow.hasAttacked).toBe(true);
      expect(bow.movesLeft).toBe(0);
    });
  });

  it('lets a melee screen finish a barbarian instead of waiting for another shot', () => {
    withAiTuning({ military: { screenHoldExchange: 2 } }, () => {
      const { state, spear, target } = defendedRaider();
      target.hp = 1;
      bumpRevision(state);
      const decision = orderFor(state, 0, spear.id, 20);
      expect(decision?.command.type).toBe('attack');
      expect(applyCommand(state, decision!.command).ok).toBe(true);
    });
  });

  it('does not count an archer on the enemy side as protected support', () => {
    withAiTuning({ military: { screenHoldExchange: 2 } }, () => {
      const { state, spear, bow } = defendedRaider();
      bow.col = 7;
      recomputeAllVisibility(state);
      bumpRevision(state);
      const decision = orderFor(state, 0, spear.id, 20);
      expect(decision?.command.type).toBe('attack');
      expect(applyCommand(state, decision!.command).ok).toBe(true);
    });
  });

  it('preserves the old barbarian exchange when the screen setting is disabled', () => {
    withAiTuning({ military: { screenHoldExchange: 0 } }, () => {
      const { state, spear } = defendedRaider();
      expect(orderFor(state, 0, spear.id, 20)?.command.type).toBe('attack');
    });
  });

  it('takes the blow once the bowman has already shot', () => {
    const { state, spear } = bothCanHit();
    const bow = state.units.find((unit) => unit.type === 'archer')!;
    bow.hasAttacked = true;
    const decision = orderFor(state, 0, spear.id);
    expect(decision?.command).toMatchObject({ type: 'attack', target: { col: 6, row: 5 } });
  });

  it('never holds a blow that would finish the defender', () => {
    const { state, spear } = bothCanHit();
    state.units.find((unit) => unit.ownerId === 1)!.hp = 1;
    const decision = orderFor(state, 0, spear.id);
    expect(decision?.command).toMatchObject({ type: 'attack', target: { col: 6, row: 5 } });
  });

  // --- (c) screen the archers ----------------------------------------------

  it('steps a bowman behind a spearman of ours when a hostile is in sight', () => {
    const { state } = front();
    // The bowman is out in the open at (6,5); our spearman holds (8,5), and the
    // enemy column stands at (9,5) — three hexes from the bow, inside
    // `military.screenRadius`, and lit for this seat by the spearman's own eyes.
    const bow = createUnit(state, 0, 'archer', 6, 5);
    const shield = createUnit(state, 0, 'warrior', 8, 5);
    shield.fortified = true;
    createUnit(state, 1, 'warrior', 9, 5);
    recomputeAllVisibility(state);
    expect(isVisibleTo(state, 0, 9, 5)).toBe(true);
    // Out of the bow's own reach, so this is a positioning decision and not a
    // shot it declined to take.
    expect(previewCombat(state, bow.id, { col: 9, row: 5 }).ok).toBe(false);

    const decision = orderFor(state, 0, bow.id);
    expect(decision?.command.type).toBe('moveUnit');
    const target = (decision!.command as { target: { col: number; row: number } }).target;
    // The claim: whatever hex it picked, one of our melee pieces is standing
    // next to it — which is the whole of "screened" in v1.
    expect(
      wrappedDistance(state.map, tileHex(at(state.map, target.col, target.row)), tileHex(at(state.map, shield.col, shield.row))),
    ).toBe(1);
    expect(labels(decision!)).toMatch(/of our melee pieces stand beside it/);
    for (const row of decision!.candidates) expect(foldTerms(row.terms)).toBe(row.score);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('leaves a bowman that is already screened to the ordinary arms', () => {
    // Same board with the bow already standing beside the spearman: the best hex
    // is the one it is on, and a positioning rule with nothing to say says
    // nothing rather than shuffling.
    const { state } = front();
    const bow = createUnit(state, 0, 'archer', 7, 5);
    const shield = createUnit(state, 0, 'warrior', 8, 5);
    shield.fortified = true;
    createUnit(state, 1, 'warrior', 9, 5);
    recomputeAllVisibility(state);
    const decision = orderFor(state, 0, bow.id);
    expect(decision).not.toBeNull();
    // It has a shot from where it stands, so what it does is shoot — which is
    // the point: the screen sits *behind* the blows.
    expect(decision!.command).toMatchObject({ type: 'attack', target: { col: 9, row: 5 } });
  });

  it('says nothing at all about a bowman with no hostile in sight', () => {
    const { state } = front();
    const bow = createUnit(state, 0, 'archer', 6, 5);
    const shield = createUnit(state, 0, 'warrior', 8, 5);
    shield.fortified = true;
    recomputeAllVisibility(state);
    const decision = orderFor(state, 0, bow.id);
    expect(decision).not.toBeNull();
    // No enemy, no camp, every town held: the piece digs in where it stands.
    expect(decision!.command.type).toBe('fortify');
  });
});

// --- 8. the campaign (W1) ---------------------------------------------------

/**
 * **The campaign** (`docs/war-diplomacy.md` §13.2–5): a seat at war gathers a
 * force, walks it to a muster short of the walls, pushes it onto the town, and
 * sends its civilians home.
 *
 * Every board here is arranged for the same reason the boards above are: the
 * claims are about *one decision*, and each of the four is a different sentence
 * that a played game could only demonstrate statistically. The slow tier plays
 * the whole thing (`aiWar.slow.test.ts`, the two-seat war) and measures what
 * arrives.
 */
describe('the original policy campaign', () => {
  /**
   * Two empires twelve hexes apart, at war, with the attacker's towns held.
   *
   * `soldiers` stand in a column at `from`; the garrison is fortified so that
   * `townsAreHeld` is satisfied without that piece being the one the blocker
   * names first. Turn 50 puts the board past the opening book.
   */
  function frontier({
    soldiers = 2,
    from = [4, 5] as [number, number],
    bow = true,
  } = {}): { state: GameState; ours: City; theirs: City; column: ReturnType<typeof createUnit>[] } {
    const state = bench(2);
    state.turn = 50;
    seat(state, 0).gold = 120;
    // Two hexes apart the *short* way: the map is a cylinder, so towns placed
    // further apart than half its width are approached round the back — which
    // the muster reads correctly and a reader of this bench would not.
    const ours = foundCityAt(state, 0, at(state.map, 2, 5));
    const theirs = foundCityAt(state, 1, at(state.map, 10, 5));
    const garrison = createUnit(state, 0, 'warrior', ours.col, ours.row);
    garrison.fortified = true;
    const theirGarrison = createUnit(state, 1, 'warrior', theirs.col, theirs.row);
    theirGarrison.fortified = true;
    const column: ReturnType<typeof createUnit>[] = [];
    for (let index = 0; index < soldiers; index++) {
      column.push(createUnit(state, 0, 'warrior', from[0], from[1] + index));
    }
    if (bow) column.push(createUnit(state, 0, 'archer', from[0] - 1, from[1]));
    openWar(state, 0, 1);
    recomputeAllVisibility(state);
    bumpRevision(state);
    return { state, ours, theirs, column };
  }

  /** The seat's decisions, driven until one is an order to this piece. */
  function orderFor(state: GameState, playerId: number, unitId: number, budget = 10): BotDecision | null {
    for (let guard = 0; guard < budget; guard++) {
      const decision = withAiTuning({ ...aiTuning(), tactics: { enabled: 0 } }, () => nextBotDecision(state, playerId));
      if (decision === null) return null;
      if ((decision.command as { unitId?: number }).unitId === unitId) return decision;
      if (!applyCommand(state, decision.command).ok) return null;
    }
    return null;
  }

  /** The first term anywhere in a tree whose label matches. Depth-first. */
  function findTerm(terms: readonly ValueTerm[], match: RegExp): ValueTerm | null {
    for (const term of terms) {
      if (match.test(term.label)) return term;
      const inside = term.parts === undefined ? null : findTerm(term.parts, match);
      if (inside !== null) return inside;
    }
    return null;
  }

  /** Every label of a term tree, flattened. */
  function termLabels(terms: readonly ValueTerm[]): string {
    return terms
      .map((term) => (term.parts === undefined ? term.label : `${term.label} | ${termLabels(term.parts)}`))
      .join(' | ');
  }

  /** Every label of a decision's term trees, flattened. */
  function labels(decision: BotDecision): string {
    return decision.candidates.map((row) => `${row.label}: ${termLabels(row.terms)}`).join(' || ');
  }

  function hexesTo(state: GameState, at: { col: number; row: number }, city: City): number {
    return wrappedDistance(
      state.map,
      tileHex(getTileAt(state.map, at.col, at.row)!),
      tileHex(getTileAt(state.map, city.col, city.row)!),
    );
  }

  // --- (a) the war is the permission, and the army gathers -------------------

  it('marches a balanced seat’s spare soldiers at the muster, and prints the campaign', () => {
    // **§13.2 in one board.** The seat is *balanced* — `military.aggression` is
    // zero, which used to gate the march entirely — and it is at war, which is
    // now the whole of the permission.
    const { state, theirs, column } = frontier({ soldiers: 2 });
    const piece = column[0]!;
    const decision = orderFor(state, 0, piece.id);
    expect(decision).not.toBeNull();
    expect(decision!.command.type).toBe('moveUnit');
    // Under the strike force, so it is gathering rather than pushing, and it
    // says so with the campaign's own sentence.
    expect(decision!.summary).toMatch(new RegExp(`the campaign on ${theirs.name}: \\d+ of 4 mustered`));
    expect(decision!.summary).toMatch(/marching to the muster at \(\d+,\d+\)/);
    expect(labels(decision!)).toMatch(/hexes to the muster at/);
    for (const row of decision!.candidates) {
      if (row.rejected !== undefined) continue;
      expect(foldTerms(row.terms)).toBe(row.score);
    }
    // And it is a step *toward* the target, which is the point of a muster.
    const target = (decision!.command as { target: { col: number; row: number } }).target;
    expect(hexesTo(state, target, theirs)).toBeLessThan(hexesTo(state, piece, theirs));
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('stops short of the walls rather than walking at them one at a time', () => {
    // The muster is `war.musterDistance` back from the town: the old
    // nearest-thing march walked each piece at the target alone, which is how a
    // seat came to have soldiers parked beside a wall they could not open.
    const { state, theirs, column } = frontier({ soldiers: 2 });
    const decision = orderFor(state, 0, column[0]!.id);
    const target = (decision!.command as { target: { col: number; row: number } }).target;
    expect(hexesTo(state, target, theirs)).toBeGreaterThanOrEqual(aiConfigFor(undefined).war.musterDistance);
  });

  /**
   * Bot batch BP16 (the audit's T4): a hurt piece that is already dug in on its
   * own ground is resting, so the campaign does not call it back to the
   * colours. Before the fix the heal arm said nothing for it ("already
   * fortified"), the campaign sent it to the muster, and the fall-back walked it
   * home again on the next turn.
   */
  it('leaves a hurt piece dug in on its own ground to mend, and calls the healthy ones', () => {
    const { state, ours, column } = frontier({ soldiers: 3, bow: false });
    for (const piece of column) piece.fortified = true;
    const hurt = column[0]!;
    hurt.hp = 30;
    state.tileOwner[tileIndex(state.map, hurt.col, hurt.row)] = ours.id;
    bumpRevision(state);
    const sitting = botSitting(0);
    const sent: BotDecision[] = [];
    for (let step = 0; step < 120; step++) {
      const decision = nextBotDecision(state, 0, sitting);
      if (decision === null) break;
      sent.push(decision);
      expect(applyCommand(state, decision.command).ok).toBe(true);
    }
    expect(sent.some((decision) => /^Calls a dug-in piece back to the colours/.test(decision.summary))).toBe(true);
    expect(sent.filter((decision) => (decision.command as { unitId?: number }).unitId === hurt.id)).toEqual([]);
    expect(hurt.fortified).not.toBeUndefined();
  });

  // --- (b) the push, and the siege exchange ---------------------------------

  /**
   * The same frontier with the force already gathered at the walls: four
   * warriors and a bow standing in the ring around the target.
   */
  function atTheWalls(): ReturnType<typeof frontier> {
    const built = frontier({ soldiers: 0, bow: false });
    const { state, theirs } = built;
    for (const [col, row] of [
      [9, 5],
      [9, 4],
      [9, 6],
      [8, 5],
    ] as const) {
      built.column.push(createUnit(state, 0, 'warrior', col, row));
    }
    // The bow stands **out of its own range of the town**, deliberately: the
    // ranged deferral (2026-09-04) would otherwise hold every melee blow here
    // for a shot the archer could take, and what is under test is the siege
    // appetite rather than that rule.
    built.column.push(createUnit(state, 0, 'archer', 6, 5));
    expect(theirs.col).toBe(10);
    recomputeAllVisibility(state);
    bumpRevision(state);
    return built;
  }

  /**
   * **The walls are the ranged pieces' business** (ruled 2026-09-15,
   * `docs/flags.md` (nnnnn)). This board used to pin the opposite claim — a
   * swordsman taking the losing blow because the push read `war.siegeExchange` —
   * and the user watched five seats spend their armies that way. The siege
   * appetite is unchanged and still buys the *screen* (the test below it); what
   * it no longer buys is melee walking into a wall at a loss.
   */
  it('holds a melee blow on the walls that would come off worse, and says the ranged pieces go first', () => {
    const { state, theirs, column } = atTheWalls();
    const piece = column[0]!;
    const blow = previewCombat(state, piece.id, { col: theirs.col, row: theirs.row });
    // The exchange is exactly the one the old siege appetite took: it deals less
    // than it takes, and it does not kill.
    if (!blow.ok) throw new Error(blow.error);
    expect(blow.damageToDefender).toBeLessThanOrEqual(blow.damageToAttacker);
    expect(blow.defenderHp).toBeGreaterThan(blow.damageToDefender);
    const decision = orderFor(state, 0, piece.id);
    expect(decision).not.toBeNull();
    expect(decision!.command.type).not.toBe('attack');
    // A held blow is a printed decision, never a silent skip.
    expect(labels(decision!)).toMatch(/is behind walls and this blow deals \d+ for \d+ — the ranged pieces go first/);
    for (const row of decision!.candidates) {
      if (row.rejected !== undefined) continue;
      expect(foldTerms(row.terms)).toBe(row.score);
    }
  });

  it('shoots the same walls with the bow, which pays nothing for the blow', () => {
    // The other half of *"ranged and siege first, or wait"*: the archer standing
    // in its own range takes the shot the swordsman held.
    const built = atTheWalls();
    const { state, theirs } = built;
    const bow = createUnit(state, 0, 'archer', 9, 7);
    recomputeAllVisibility(state);
    bumpRevision(state);
    const shot = previewCombat(state, bow.id, { col: theirs.col, row: theirs.row });
    expect(shot.ok && shot.damageToAttacker).toBe(0);
    const decision = orderFor(state, 0, bow.id, 20);
    expect(decision?.command).toMatchObject({
      type: 'attack',
      unitId: bow.id,
      target: { col: theirs.col, row: theirs.row },
    });
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('still trades down at the siege exchange against the pieces screening the town', () => {
    // `war.siegeExchange` is what an army pays to break the line *beside* the
    // walls, and it survives the ruling above: this defender is dug in on flat
    // ground, which is a piece an army goes through rather than waits out.
    const built = atTheWalls();
    const { state, theirs, column } = built;
    const screen = createUnit(state, 1, 'warrior', theirs.col, theirs.row - 1);
    screen.fortified = true;
    recomputeAllVisibility(state);
    bumpRevision(state);
    // The piece standing beside it already, rather than a fresh one: the whole
    // column is at the walls, which is what makes this a push.
    const ours = column[1]!;
    const blow = previewCombat(state, ours.id, { col: screen.col, row: screen.row });
    if (!blow.ok) throw new Error(blow.error);
    // The exchange a balanced seat's own floor refuses, and the push takes.
    expect(blow.damageToDefender).toBeLessThan(blow.damageToAttacker);
    expect(blow.damageToDefender).toBeGreaterThan(blow.damageToAttacker * 0.3);
    const decision = orderFor(state, 0, ours.id, 20);
    expect(decision?.command).toMatchObject({
      type: 'attack',
      unitId: ours.id,
      target: { col: screen.col, row: screen.row },
    });
    expect(decision!.summary).toMatch(/The force is at the walls/);
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('refuses the same blow when the force is not there', () => {
    // One warrior at the wall and nothing else: under the strike force, so the
    // push is not on and the seat's own appetite decides — and it says no.
    const built = frontier({ soldiers: 0, bow: false });
    const { state, theirs } = built;
    const lone = createUnit(state, 0, 'warrior', 9, 5);
    recomputeAllVisibility(state);
    bumpRevision(state);
    const blow = previewCombat(state, lone.id, { col: theirs.col, row: theirs.row });
    expect(blow.ok && blow.damageToDefender <= blow.damageToAttacker).toBe(true);
    const decision = orderFor(state, 0, lone.id);
    expect(decision).not.toBeNull();
    expect(decision!.command.type).not.toBe('attack');
  });

  /**
   * **The rally** (ruled 2026-09-15, `docs/flags.md` (nnnnn): *"a column masses
   * to the strike force before it walks in rather than arriving one piece a
   * turn"*).
   *
   * The fault was in the counting: a border town of this empire's frequently
   * stands nearer the target than the muster does, so every spearman holding it
   * counted as *gathered*, the plan read itself as mustered with one piece at
   * the front, and the army arrived at the walls one soldier a turn.
   */
  it('does not count the pieces holding a town as part of the column', () => {
    const { state, theirs } = frontier({ soldiers: 0, bow: false });
    // A border town of ours, nearer the target than the muster is, with three
    // soldiers holding it.
    const border = foundCityAt(state, 0, at(state.map, 8, 5));
    const held = [
      createUnit(state, 0, 'warrior', border.col, border.row),
      createUnit(state, 0, 'warrior', border.col, border.row + 1),
      createUnit(state, 0, 'warrior', border.col, border.row - 1),
    ];
    recomputeAllVisibility(state);
    bumpRevision(state);
    const muster = { col: 7, row: 5 };
    const column = musteredNear(state, 0, muster, aiConfigFor(undefined).war.musterRadius, theirs);
    // The two beside the town are the column; the one standing *in* it is not.
    expect(column.map((unit) => unit.id)).not.toContain(held[0]!.id);
    expect(column.map((unit) => unit.id)).toEqual(expect.arrayContaining([held[1]!.id, held[2]!.id]));
  });

  // --- (c) civilians at war flee --------------------------------------------

  it('walks a worker out of enemy fields and home', () => {
    const { state, ours, theirs } = frontier({ soldiers: 0, bow: false });
    // A hex of theirs, with our worker standing on it: the user's own complaint
    // (2026-09-07, "a worker in my lands standing on a tile i want to improve").
    const hex = at(state.map, theirs.col - 2, theirs.row);
    state.tileOwner[tileIndex(state.map, hex.col, hex.row)] = theirs.id;
    const worker = createUnit(state, 0, 'worker', hex.col, hex.row);
    recomputeAllVisibility(state);
    bumpRevision(state);
    const decision = orderFor(state, 0, worker.id);
    expect(decision?.command).toMatchObject({
      type: 'moveUnit',
      unitId: worker.id,
      target: { col: ours.col, row: ours.row },
    });
    expect(decision!.summary).toMatch(/own fields under it, and a war on with them/);
    for (const row of decision!.candidates) {
      if (row.rejected !== undefined) continue;
      expect(foldTerms(row.terms)).toBe(row.score);
    }
    expect(applyCommand(state, decision!.command).ok).toBe(true);
  });

  it('leaves the same worker alone on its own ground at peace', () => {
    // The other half: nothing about the flight fires without a war, or every
    // worker in the game would run home the first time it crossed a border.
    const { state, ours } = frontier({ soldiers: 0, bow: false });
    closeWar(state, 0, 1);
    const worker = createUnit(state, 0, 'worker', ours.col + 1, ours.row);
    bumpRevision(state);
    const decision = orderFor(state, 0, worker.id);
    expect(decision === null || decision.summary).not.toMatch(/runs the \d+ hexes home/);
  });

  // --- (d) the war economy --------------------------------------------------

  /** The soldier row of this seat's next production table, or `null`. */
  function soldierRow(state: GameState, label = 'Warrior'): BotCandidate | null {
    for (let guard = 0; guard < 12; guard++) {
      const decision = nextBotDecision(state, 0);
      if (decision === null) return null;
      if (decision.command.type === 'setCityProduction') {
        return decision.candidates.find((row) => row.label === label) ?? null;
      }
      if (!applyCommand(state, decision.command).ok) return null;
    }
    return null;
  }

  it('wants the strike force besides its garrisons while a war is on', () => {
    // §13.5, the war economy. The same board twice; the only difference is the
    // war, and the printed note is what the levy is actually reading.
    const fighting = frontier({ soldiers: 1, bow: false });
    const row = soldierRow(fighting.state);
    expect(row).not.toBeNull();
    expect(termLabels(row!.terms)).toMatch(
      new RegExp(`a war on wants a strike force of ${aiConfigFor(undefined).war.strikeForce} besides`),
    );

    const quiet = frontier({ soldiers: 1, bow: false });
    closeWar(quiet.state, 0, 1);
    const peaceRow = soldierRow(quiet.state);
    expect(peaceRow).not.toBeNull();
    expect(termLabels(peaceRow!.terms)).not.toMatch(/a war on wants a strike force/);
    // A war on wants more army, so the same soldier is charged less of a surplus.
    expect(row!.score).toBeGreaterThan(peaceRow!.score);
  });

  // --- (e) the wall's other half (batch X5, re-aimed X5c) --------------------

  /**
   * The frontier read from the **other** end: the column is theirs and it is
   * standing at our gate, which is the board a wall is actually for.
   *
   * **Batch X5c** re-priced the hit-point line as a share of the town's bar
   * rather than as points of strength (`docs/flags.md` item (ggg)), so this
   * bench's claim moved with it: the wall's rank *rises* here, and no longer
   * fronts the queue. The figures are on the first test, which is where the
   * ruling asked for them.
   *
   * Three towns rather than one, so the expansion chain's falloff has done its
   * work and a settler is not the obvious answer to a siege — otherwise the
   * front of the queue is a question about `weights.city` rather than about the
   * walls. The technologies are handed over rather than researched: which turn a
   * seat reaches Stonecraft is `tech.test.ts`' subject, not this one's.
   */
  function besiegedTown(): { state: GameState; ours: City } {
    const state = bench(2);
    state.turn = 50;
    const us = seat(state, 0);
    us.gold = 120;
    for (const tech of ['earthenware', 'stonecraft'] as const) {
      if (!us.techsResearched.includes(tech)) us.techsResearched.push(tech);
    }
    const ours = foundCityAt(state, 0, at(state.map, 4, 5));
    ours.population = 5;
    foundCityAt(state, 0, at(state.map, 1, 1));
    foundCityAt(state, 0, at(state.map, 1, 9));
    foundCityAt(state, 1, at(state.map, 12, 5));
    const garrison = createUnit(state, 0, 'warrior', ours.col, ours.row);
    garrison.fortified = true;
    // Their column, inside `threat.radius` of our town — the whole of what
    // `ValueContext.threat` reads.
    for (const [col, row] of [
      [6, 5],
      [6, 4],
      [6, 6],
      [7, 5],
    ] as const) {
      createUnit(state, 1, 'warrior', col, row);
    }
    openWar(state, 0, 1);
    recomputeAllVisibility(state);
    bumpRevision(state);
    return { state, ours };
  }

  /** The town's own production table, walked to under one fixed condition. */
  function tableAt(state: GameState): BotDecision | null {
    const decision = nextBotDecision(state, 0);
    return decision === null || decision.command.type !== 'setCityProduction' ? null : decision;
  }

  it('reads a besieged town’s wall as a share of its bar, and still does not front it', () => {
    // **X5's acceptance, arranged — and X5c's, which is the honest half of it.**
    // One board, one decision, on a bench at threat 4 with the happiness price at
    // its ceiling.
    //
    // X5 put the Palisade at the **front** of the queue here, and paid for it
    // everywhere else: the wall half alone cost the mean seat nine citizens,
    // thirty-four food and nine science on the t100 probe, because a point of
    // hit points was priced as a point of strength. Measured on this bench, the
    // three readings of the Palisade's turn of build effort were
    //
    //   · **no wall line at all** 4.81 — fifth of nine, the town raises a
    //     Warrior (17.80);
    //   · **X5's points** 19.23 — first of nine, ahead of a Warrior at 16.52;
    //   · **X5c's share** 5.81 — **fourth** of nine, the town still raises a
    //     Warrior (17.30).
    //
    // So the acceptance is that the line is *there*, that it is a gain, and that
    // it does not buy the front of the queue. The raw line behind it fell
    // 375 → 26.09 — a wall's fifteen hit points on a bar of a hundred and fifteen
    // is an eighth again of however long this town lasts, not five soldiers
    // standing on it, and this town's whole defence is worth 40 (a strength of 8
    // at the military weight).
    const { state } = besiegedTown();
    for (let guard = 0; guard < 14; guard++) {
      const decision = nextBotDecision(state, 0);
      if (decision === null || decision.command.type === 'setCityProduction') break;
      expect(applyCommand(state, decision.command).ok).toBe(true);
    }
    const ctx = valueContext(state, seat(state, 0));
    expect(ctx.threat).toBe(4);

    const table = tableAt(state)!;
    const wall = table.candidates.find((row) => row.label === buildingDef('palisade').name)!;
    expect(termLabels(wall.terms)).toMatch(/town hit points/);
    const line = findTerm(wall.terms, /town hit points/)!;
    expect(line.value).toBeGreaterThan(0);
    // Not the front of the queue: a threatened town reads its wall for what it is
    // and still raises a soldier. Read as a place off the table rather than as a
    // number, so the claim survives a row joining the list.
    expect(table.candidates.find((row) => row.chosen)!.label).not.toBe(buildingDef('palisade').name);
    const rank = table.candidates
      .filter((row) => row.rejected === undefined)
      .sort((a, b) => b.score - a.score)
      .findIndex((row) => row.label === buildingDef('palisade').name);
    expect(rank).toBeGreaterThan(0);
    // The wall's whole raw line, before the amortiser: the row's hit points as
    // a share of the bar this town would carry holding it, times what this
    // town's defence is worth at the strength line's own rate, times the threat
    // this seat reads. Both halves are the simulation's own readings.
    const town = state.cities.find((city) => city.ownerId === 0 && city.population === 5)!;
    const hp = foldBuildingCityStat(buildingCityHp({ buildings: ['palisade'] }));
    const bar = cityMaxHp({ ...town, buildings: [...town.buildings, 'palisade'] });
    const defence = cityBaseStrength(state, town) * aiConfigFor(undefined).weights.military;
    expect(line.value).toBeCloseTo((hp / bar) * defence * (1 + ctx.threat), 10);
    // X5c's own sentence, asserted rather than remembered: a course of stone is
    // worth strictly less than the whole of what defending this town is worth.
    expect(line.value).toBeLessThan(defence * (1 + ctx.threat));
    for (const row of table.candidates) {
      if (row.rejected !== undefined) continue;
      expect(foldTerms(row.terms)).toBe(row.score);
    }
  });

  it('says nothing about hit points in a town nobody is walking at', () => {
    // The other half: the line is a `1 + threat` multiple like the strength line
    // beside it, so at peace it is the share at the quiet price — and the wall
    // does not front a queue merely for existing.
    const { state } = besiegedTown();
    closeWar(state, 0, 1);
    state.units = state.units.filter((unit) => unit.ownerId === 0);
    recomputeAllVisibility(state);
    bumpRevision(state);
    const ctx = valueContext(state, seat(state, 0));
    expect(ctx.threat).toBe(0);
    const town = state.cities.find((city) => city.ownerId === 0 && city.population === 5)!;
    const row = explainBuildingRow('palisade', ctx, town);
    const hp = foldBuildingCityStat(buildingCityHp({ buildings: ['palisade'] }));
    const bar = cityMaxHp({ ...town, buildings: [...town.buildings, 'palisade'] });
    expect(findTerm(row.terms, /town hit points/)!.value).toBeCloseTo(
      (hp / bar) * cityBaseStrength(state, town) * aiConfigFor(undefined).weights.military,
      10,
    );
  });
});

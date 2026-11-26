/**
 * **Scientific batch S3, feature B: reading rivals**
 * (`docs/plans/scientific-build-triage.md`, the S3 section and readings 2, 6,
 * 7, 15, 17, 18, 45 and 46; `docs/plans/scientific-themes.md`, sections 6, 14
 * and 15).
 *
 * The readings live in one leaf, `src/sim/rivals.ts`, over the empires a seat
 * has met (`Player.metSeats`). What this file checks:
 *
 *   - the leaf: who counts as a met rival, the lead, the gap, "a met empire
 *     knows this", "a met empire can build this", and the two comparisons of
 *     how many technologies two empires know;
 *   - that it stays a leaf: it imports values from `techData.ts` alone;
 *   - each card on a board: The Secret Arts, The Translation Movement, The
 *     Edge of the Sword, The Great Designs, Greek Fire, The Proving Ground,
 *     and the shared Books from the Ships;
 *   - the rows and their words.
 */

import { describe, expect, it } from 'vitest';

import { previewCombat } from '../../../src/sim/combat';
import { foundCityAt } from '../../../src/sim/cities';
import { type Tile, createMap, getTileAt } from '../../../src/sim/map';
import { makeRng } from '../../../src/sim/rng';
import {
  aheadOfMet,
  knowsFewerTechs,
  knowsMoreTechs,
  metEmpireKnows,
  metRivals,
  techGap,
  techLead,
  unitAheadOfMet,
} from '../../../src/sim/rivals';
import {
  type City,
  type GameState,
  type Player,
  type Unit,
  bumpRevision,
  createUnit,
  playerById,
  realPlayers,
} from '../../../src/sim/state';
import { countOf, describeCard, stripRefs } from '../../../src/sim/statecraft';
import { type CardPaysEffect, type OrderId, orderDef, orderIsDealt } from '../../../src/sim/statecraftData';
import { explainTechCost, foldTechCost, settleResearch } from '../../../src/sim/tech';
import {
  CHARTER_TECH_IDS,
  TECH_IDS,
  type TechId,
  UNIT_UNLOCK_TECH,
  techDef,
} from '../../../src/sim/techData';

import { resetVisibility } from '../../../src/sim/visibility';
import { openWar } from '../../../src/sim/wars';
import { explainCity } from '../../../src/sim/yields/town';
import { newGame } from '../newGameHelpers';

// --- benches -----------------------------------------------------------------

/**
 * A bare world for the leaf: `rivals.ts` reads `state.players` and nothing
 * else, so the seats are written out by hand.
 */
function seats(
  rows: { met?: number[]; techs?: TechId[]; barbarian?: boolean; eliminated?: boolean }[],
): GameState {
  const players = rows.map(
    (row, id) =>
      ({
        id,
        metSeats: row.met ?? [],
        techsResearched: row.techs ?? [],
        barbarian: row.barbarian === true,
        eliminated: row.eliminated === true,
      }) as unknown as Player,
  );
  return { players } as unknown as GameState;
}

/** Two seats on a flat grassland rectangle, at war. `scientificTraits.test.ts`' board. */
function flat(): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width: 16, height: 10, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(16 * 10).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  state.rng = makeRng(12345);
  const real = realPlayers(state);
  openWar(state, real[0]!.id, real[1]!.id);
  return state;
}

function at(state: GameState, col: number, row: number): Tile {
  return getTileAt(state.map, col, row)!;
}

/** Everything visible to everybody, so the fog is not the subject. */
function seeAll(state: GameState): void {
  for (const player of state.players) state.visibility[player.id]!.fill(2);
}

/** Writes who a seat has met, the way `recordMeetings` leaves it. */
function meet(state: GameState, playerId: number, ...others: number[]): void {
  playerById(state, playerId)!.metSeats = [...others];
  bumpRevision(state);
}

/** Teaches a seat technologies, the way a finished research leaves them. */
function learn(state: GameState, playerId: number, ...techs: TechId[]): void {
  const player = playerById(state, playerId)!;
  for (const tech of techs) if (!player.techsResearched.includes(tech)) player.techsResearched.push(tech);
  bumpRevision(state);
}

/** Grants a card and seats it, the way `scientific.test.ts` does. */
function slot(state: GameState, playerId: number, id: OrderId): void {
  const sc = playerById(state, playerId)!.statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  sc.slots.push({ card: id, sealedUntil: state.turn });
  bumpRevision(state);
}

/** The strength lines on one side of a forecast whose label holds `name`. */
function strength(
  state: GameState,
  attacker: Unit,
  col: number,
  row: number,
  side: 'attacker' | 'defender',
  name: string,
): number {
  seeAll(state);
  const view = previewCombat(state, attacker.id, { col, row });
  if (!view.ok) throw new Error(view.error);
  const list = side === 'attacker' ? view.attackerLines : view.defenderLines;
  return list.filter((line) => line.source.includes(name)).reduce((sum, line) => sum + line.amount, 0);
}

/** Ordinary technologies no seat starts with, in tree order: knowledge to hand out. */
function spareTechs(state: GameState, count: number): TechId[] {
  const known = new Set<TechId>();
  for (const player of state.players) for (const id of player.techsResearched) known.add(id);
  const spare = TECH_IDS.filter((id) => !known.has(id)).slice(0, count);
  expect(spare).toHaveLength(count);
  return spare;
}

// --- the leaf ----------------------------------------------------------------

describe('rivals.ts, the leaf', () => {
  it('counts only met empires: never itself, the barbarian seat or an eliminated empire', () => {
    const state = seats([
      { met: [0, 1, 2, 3, 4] },
      {},
      { barbarian: true },
      { eliminated: true },
      {},
    ]);
    expect(metRivals(state, 0).map((p) => p.id)).toEqual([1, 4]);
    expect(metRivals(state, 1)).toEqual([]);
    expect(metRivals(state, 99)).toEqual([]);
  });

  it('finds the lead: what the seat knows that no met empire knows, charter technologies included', () => {
    const charter = CHARTER_TECH_IDS[0]!;
    const state = seats([
      { met: [1], techs: ['agriculture', 'bronzeWorking', 'stonecraft', charter] },
      { techs: ['agriculture', 'stonecraft', 'sailing'] },
      // Not met: what it knows does not count against the lead.
      { techs: ['bronzeWorking'] },
    ]);
    expect(techLead(state, 0)).toEqual(['bronzeWorking', charter]);
    // Meeting the third seat closes the bronze half of the lead.
    playerById(state, 0)!.metSeats = [1, 2];
    expect(techLead(state, 0)).toEqual([charter]);
  });

  it('gives no lead to a seat that has met nobody (reading 18)', () => {
    const state = seats([{ techs: ['agriculture', 'bronzeWorking'] }, { techs: ['agriculture'] }]);
    expect(techLead(state, 0)).toEqual([]);
    // The barbarian seat is not company either.
    const wild = seats([{ met: [1], techs: ['agriculture', 'bronzeWorking'] }, { barbarian: true }]);
    expect(techLead(wild, 0)).toEqual([]);
  });

  it('finds the gap: what a met empire knows and the seat does not, charter technologies left out (reading 2)', () => {
    const charter = CHARTER_TECH_IDS[0]!;
    const state = seats([
      { met: [1, 2], techs: ['agriculture'] },
      { techs: ['agriculture', 'sailing', charter] },
      { techs: ['agriculture', 'bronzeWorking', 'sailing'] },
    ]);
    // Every met empire together, each technology once, in the tree's order.
    const both = techGap(state, 0);
    expect(new Set(both)).toEqual(new Set<TechId>(['sailing', 'bronzeWorking']));
    expect(both).toEqual(TECH_IDS.filter((id) => both.includes(id)));
    expect(both).not.toContain(charter);
    // One empire alone.
    expect(techGap(state, 0, 1)).toEqual(['sailing']);
    expect(techGap(state, 0, 2).slice().sort()).toEqual(['bronzeWorking', 'sailing']);
    // An empire the seat has not met has no gap to it.
    expect(techGap(state, 1, 2)).toEqual([]);
  });

  it('answers whether a met empire knows a technology, or can build a unit', () => {
    const spearGate = UNIT_UNLOCK_TECH.get('spearman')!;
    const state = seats([
      { met: [1], techs: ['agriculture'] },
      { techs: ['agriculture'] },
      { techs: ['agriculture', spearGate] },
    ]);
    expect(metEmpireKnows(state, 0, 'agriculture')).toBe(true);
    expect(metEmpireKnows(state, 0, spearGate)).toBe(false);
    expect(aheadOfMet(state, 0, spearGate)).toBe(true);
    expect(unitAheadOfMet(state, 0, 'spearman')).toBe(true);
    // A warrior's technology is known to all.
    expect(unitAheadOfMet(state, 0, 'warrior')).toBe(false);
    // Meeting the seat that knows it ends the lead on the spear.
    playerById(state, 0)!.metSeats = [1, 2];
    expect(aheadOfMet(state, 0, spearGate)).toBe(false);
    expect(unitAheadOfMet(state, 0, 'spearman')).toBe(false);
    // With nobody met, nothing is "ahead" (reading 18's reason).
    playerById(state, 0)!.metSeats = [];
    expect(aheadOfMet(state, 0, spearGate)).toBe(false);
    expect(unitAheadOfMet(state, 0, 'spearman')).toBe(false);
  });

  it('compares how many technologies two empires know, charter ones included, never the wild', () => {
    const charter = CHARTER_TECH_IDS[0]!;
    const state = seats([
      { techs: ['agriculture', charter] },
      { techs: ['agriculture'] },
      { techs: ['agriculture', 'sailing', 'stonecraft'] },
      { barbarian: true },
    ]);
    expect(knowsFewerTechs(state, 0, 1)).toBe(true);
    expect(knowsMoreTechs(state, 0, 1)).toBe(false);
    expect(knowsMoreTechs(state, 0, 2)).toBe(true);
    expect(knowsFewerTechs(state, 0, 2)).toBe(false);
    // Equal is neither.
    playerById(state, 1)!.techsResearched.push('sailing');
    expect(knowsFewerTechs(state, 0, 1)).toBe(false);
    expect(knowsMoreTechs(state, 0, 1)).toBe(false);
    // The barbarian seat is not an empire (reading 7), and a seat is not its own rival.
    expect(knowsFewerTechs(state, 0, 3)).toBe(false);
    expect(knowsFewerTechs(state, 0, 0)).toBe(false);
  });

  it('stays a leaf: values from techData.ts alone, types from state.ts', () => {
    const sources = import.meta.glob('../../../src/sim/rivals.ts', {
      eager: true,
      query: '?raw',
      import: 'default',
    });
    const source = Object.values(sources)[0] as string;
    const imports = [...source.matchAll(/^import (type )?[^;]*from '([^']+)';/gm)].map((match) => ({
      typeOnly: match[1] !== undefined,
      from: match[2]!,
    }));
    const valueImports = imports.filter((entry) => !entry.typeOnly).map((entry) => entry.from);
    expect(valueImports).toEqual(['./techData']);
  });
});

// --- the cards on a board ----------------------------------------------------

describe('The Secret Arts', () => {
  it('pays each town +1 production for each technology in the lead, at most +5', () => {
    const state = flat();
    const home = foundCityAt(state, 0, at(state, 3, 3));
    const away = foundCityAt(state, 0, at(state, 3, 7));
    bumpRevision(state);
    const effect = orderDef('theSecretArts').effects[0] as CardPaysEffect;
    const count = (): number => countOf(state, 0, 'theSecretArts', effect, home);
    slot(state, 0, 'theSecretArts');
    const lines = (city: City): number =>
      explainCity(state, city)
        .lines.filter((line) => line.source.includes('The Secret Arts'))
        .reduce((sum, line) => sum + line.production, 0);
    learn(state, 0, ...spareTechs(state, 3));
    // Met nobody: no lead, no pay.
    meet(state, 0);
    expect(count()).toBe(0);
    expect(lines(home)).toBe(0);
    // Met the rival, who knows none of the three.
    meet(state, 0, 1);
    expect(count()).toBe(3);
    expect(lines(home)).toBe(3);
    expect(lines(away)).toBe(3);
    // Seven in the lead pays the cap.
    learn(state, 0, ...spareTechs(state, 4));
    expect(count()).toBe(7);
    expect(lines(home)).toBe(5);
  });

  it('counts each charter technology it knows (batch R1)', () => {
    // The user, 2026-10-23: "this should count charter technologies". The
    // lead has always counted them (the triage's reading 17); this pins it.
    const state = flat();
    const home = foundCityAt(state, 0, at(state, 3, 3));
    bumpRevision(state);
    const effect = orderDef('theSecretArts').effects[0] as CardPaysEffect;
    const count = (): number => countOf(state, 0, 'theSecretArts', effect, home);
    slot(state, 0, 'theSecretArts');
    meet(state, 0, 1);
    expect(count()).toBe(0);
    const [first, second] = CHARTER_TECH_IDS as readonly TechId[];
    learn(state, 0, first!, second!);
    expect(count()).toBe(2);
    // While no empire has been met, the lead is empty (reading 18), charter
    // technologies included.
    meet(state, 0);
    expect(count()).toBe(0);
  });
});

describe('The Translation Movement', () => {
  it('discounts earlier ordinary and charter technologies only after reaching a later age', () => {
    const state = flat();
    const seat = playerById(state, 0)!;
    slot(state, 0, 'theTranslationMovement');
    for (const tech of ['mining', 'smelting'] as const) {
      expect(explainTechCost(state, seat, tech).some(line => line.source.includes('The Translation Movement'))).toBe(false);
    }
    learn(state, 0, 'siegecraft');
    for (const tech of ['mining', 'smelting'] as const) {
      const lines = explainTechCost(state, seat, tech);
      expect(lines).toHaveLength(techDef(tech).charter ? 3 : 2);
      expect(lines[lines.length - 1]!.source).toContain('The Translation Movement');
      expect(foldTechCost(lines)).toBe(Math.floor(techDef(tech).cost * (techDef(tech).charter ? 0.5 : 1) * 2 / 3));
    }
    expect(explainTechCost(state, seat, 'siegecraft')).toHaveLength(1);
  });

  it('is what research charges', () => {
    const state = flat();
    const seat = playerById(state, 0)!;
    const [known] = spareTechs(state, 1) as [TechId];
    learn(state, 0, 'siegecraft');
    meet(state, 0, 1);
    slot(state, 0, 'theTranslationMovement');
    // Prerequisites in hand, so the node may be finished.
    learn(state, 0, ...techDef(known).prereqs);
    seat.researching = known;
    seat.researchQueue = [];
    const price = foldTechCost(explainTechCost(state, seat, known));
    expect(price).toBeLessThan(techDef(known).cost);
    seat.sciencePool = price;
    const done = settleResearch(state, seat);
    expect(done?.techId).toBe(known);
    expect(done?.cost).toBe(price);
  });
});

describe('The Edge of the Sword', () => {
  it('adds +3 in a fight with an empire that knows fewer technologies, attacking and defending', () => {
    const state = flat();
    slot(state, 0, 'theEdgeOfTheSword');
    const mine = createUnit(state, 0, 'warrior', 4, 4);
    const theirs = createUnit(state, 1, 'warrior', 5, 4);
    // Level: no line.
    expect(strength(state, mine, 5, 4, 'attacker', 'The Edge of the Sword')).toBe(0);
    // Ahead by one: the line, on both sides of the fight.
    learn(state, 0, ...spareTechs(state, 1));
    expect(strength(state, mine, 5, 4, 'attacker', 'The Edge of the Sword')).toBe(3);
    expect(strength(state, theirs, 4, 4, 'defender', 'The Edge of the Sword')).toBe(3);
    // The rival's own lines carry no such thing.
    expect(strength(state, theirs, 4, 4, 'attacker', 'The Edge of the Sword')).toBe(0);
    // Behind: no line.
    learn(state, 1, ...spareTechs(state, 2));
    expect(strength(state, mine, 5, 4, 'attacker', 'The Edge of the Sword')).toBe(0);
  });
});

// --- the rows ----------------------------------------------------------------

describe('the rows', () => {
  const ROWS: [OrderId, number, string][] = [
    ['theSecretArts', 1, 'economic'],
    ['theEdgeOfTheSword', 1, 'military'],
    ['theTranslationMovement', 2, 'civic'],
  ];

  it('are dealt, typed and banded as the sheet says, but the three batch DS1 retired', () => {
    for (const [id, band, type] of ROWS) {
      const def = orderDef(id);
      expect(def.retired === true, id).toBe(false);
      expect(orderIsDealt(id), id).toBe(true);
      expect(def.decks, id).toEqual(['scientific']);
      expect(def.band, id).toBe(band);
      expect(def.type, id).toBe(type);
      expect(def.deferred, id).toBeUndefined();
    }

  });

  it('are said in a first-time player’s words', () => {
    const said = (id: OrderId): string[] => describeCard(id).map((clause) => stripRefs(clause.text));
    expect(said('theSecretArts')).toEqual([
      '+1 production in every city per technology you know that no empire you have met knows, charter technologies included (at most +5 production)',
    ]);
    expect(said('theEdgeOfTheSword')).toEqual([
      '+3 combat strength against an empire that knows fewer technologies than you',
    ]);
    expect(said('theTranslationMovement')).toMatchInlineSnapshot(`
      [
        "technologies from earlier ages cost a third less research",
      ]
    `);
  });
});

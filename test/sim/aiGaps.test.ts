/**
 * **Four things the bots never did** (2026-12-28, `docs/flags.md`, "Four gaps in
 * the bots"). Saved bot games took the first boon of every ruin, never annexed a
 * captured town, never cleared a forest, and let faith pile up. One group of
 * tests for each:
 *
 *   - a ruin's boons are priced, and the best one is taken;
 *   - a puppet is annexed when that is worth more than the meters it asks for;
 *   - a worker clears a forest for its timber, or for a better work than a lumber
 *     camp, and keeps the trees where the camp is the better work;
 *   - faith buys preachers for the citizens still to win, and no more preachers
 *     than there are towns for.
 */

import { describe, expect, it } from 'vitest';

import { setAiTuning } from '../../src/ai/aiConfig';
import { botSitting, nextBotDecision, valueContext } from '../../src/ai/bot';
import { foldTerms } from '../../src/ai/decision';
import { missionProspects, missionsInHand } from '../../src/ai/missions';
import type { Want } from '../../src/ai/wants';
import { foundCityAt, ownedTiles } from '../../src/sim/cities';
import { applyCommand } from '../../src/sim/commands';
import { chargesLeft } from '../../src/sim/improvements';
import { createMap, getTileAt } from '../../src/sim/map';
import { foundReligion } from '../../src/sim/religion';
import { type City, type GameState, type Player, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import { recomputeAllVisibility, resetVisibility } from '../../src/sim/visibility';
import { UNIT_UNLOCK_TECH } from '../../src/sim/techData';
import { newGame } from './newGameHelpers';

/** Two seats at peace on open grassland, with a town for each entry, all of it seen. */
function board(ours: [number, number][], theirs: [number, number][]): { state: GameState; player: Player; towns: City[]; foreign: City[] } {
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
    ],
  });
  state.map = createMap({ width: 40, height: 20, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(40 * 20).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  const towns = ours.map(([col, row]) => foundCityAt(state, 0, getTileAt(state.map, col, row)!));
  const foreign = theirs.map(([col, row]) => foundCityAt(state, 1, getTileAt(state.map, col, row)!));
  // An eye beside each foreign town, so seat 0 has found it.
  for (const [col, row] of theirs) createUnit(state, 0, 'scout', col - 1, row);
  recomputeAllVisibility(state);
  bumpRevision(state);
  return { state, player: playerById(state, 0)!, towns, foreign };
}

/** Runs `body` with some knobs changed for every seat, and puts the sheet back. */
function tuned(sheet: Parameters<typeof setAiTuning>[0], body: () => void): void {
  setAiTuning(sheet);
  try {
    body();
  } finally {
    setAiTuning(null);
  }
}

describe('a ruin', () => {
  /** The boon seat 0 takes when this ruin is dealt to it. */
  function takes(options: string[], arrange: (set: ReturnType<typeof board>) => void): string {
    const set = board([[5, 5]], []);
    const { state, player } = set;
    arrange(set);
    player.pendingDiscovery = { col: 6, row: 5, kind: 'ruins', options } as never;
    bumpRevision(state);
    const sitting = botSitting(0);
    for (let step = 0; step < 40; step++) {
      const decision = nextBotDecision(state, 0, sitting)!;
      if (decision.command.type === 'chooseDiscovery') {
        const scores = decision.candidates.map((row) => row.score);
        const { optionIndex } = decision.command;
        expect(scores[optionIndex]).toBe(Math.max(...scores));
        expect(applyCommand(state, decision.command).ok).toBe(true);
        return options[optionIndex]!;
      }
      if (!applyCommand(state, decision.command).ok) break;
    }
    return 'nothing';
  }

  it('gives an early seat with ground to work a worker, and not the first boon dealt', () => {
    expect(
      takes(['tradersHoard', 'laborersJoinYou', 'masonsHoard'], ({ player }) => {
        player.techsResearched.push('agriculture' as never);
      }),
    ).toBe('laborersJoinYou');
  });

  it('takes no fourth scout', () => {
    const taken = takes(['aGuideOffersService', 'tradersHoard', 'masonsHoard'], ({ state }) => {
      for (const row of [8, 9, 10]) createUnit(state, 0, 'scout', 8, row);
    });
    expect(taken).not.toBe('aGuideOffersService');
  });
});

describe('a captured town', () => {
  /** Whether seat 0 annexes its puppet this turn, at this share. */
  function annexes(share: number, unrest = false): boolean {
    let sent = false;
    tuned({ war: { annexShare: share } }, () => {
      const { state, towns } = board([[5, 5], [12, 5]], []);
      towns[1]!.puppet = true;
      towns[1]!.population = 6;
      if (unrest) towns[1]!.unrest = { since: state.turn, progress: 0 } as never;
      bumpRevision(state);
      const sitting = botSitting(0);
      for (let step = 0; step < 60 && !sent; step++) {
        const decision = nextBotDecision(state, 0, sitting);
        if (decision === null || decision.command.type === 'endTurn') break;
        sent = decision.command.type === 'annexCity';
        if (!applyCommand(state, decision.command).ok) break;
      }
      if (sent) expect(towns[1]!.puppet).toBeUndefined();
    });
    return sent;
  }

  it('is annexed when its own choices are worth more than the meters it asks for', () => {
    expect(annexes(1)).toBe(true);
    expect(annexes(0)).toBe(false);
  });

  it('waits until its unrest is over', () => {
    expect(annexes(1, true)).toBe(false);
  });
});

describe('a worker beside a forest', () => {
  it('clears it when the ground has no better work, and the town gets the timber', () => {
    const { state, player, towns } = board([[5, 5]], []);
    player.techsResearched.push('mining' as never);
    // Every other hex the town owns has its farm already.
    for (const tile of ownedTiles(state, towns[0]!)) tile.improvement = 'farm';
    const wood = getTileAt(state.map, 6, 5)!;
    delete wood.improvement;
    wood.feature = 'forest';
    const worker = createUnit(state, 0, 'worker', 6, 5);
    bumpRevision(state);
    const before = towns[0]!.hammerBasket;
    const sitting = botSitting(0);
    let chopped = false;
    for (let step = 0; step < 60 && !chopped; step++) {
      const decision = nextBotDecision(state, 0, sitting);
      if (decision === null || decision.command.type === 'endTurn') break;
      if (decision.command.type === 'chopFeature') {
        const row = decision.candidates.find((one) => one.chosen)!;
        expect(foldTerms(row.terms)).toBeCloseTo(row.score, 9);
        expect((decision.command as { unitId: number }).unitId).toBe(worker.id);
        chopped = true;
      }
      if (!applyCommand(state, decision.command).ok) break;
    }
    expect(chopped).toBe(true);
    expect(wood.feature).toBe('none');
    expect(towns[0]!.hammerBasket + towns[0]!.buildings.length).toBeGreaterThan(before);
  });

  /** What a worker on a forest hex does there, with every other hex already worked. */
  function onForest(ground: { terrain?: string; hills?: boolean; freshwater?: boolean }, techs: string[]): string[] {
    const { state, player, towns } = board([[5, 5]], []);
    for (const tech of techs) player.techsResearched.push(tech as never);
    for (const tile of ownedTiles(state, towns[0]!)) tile.improvement = 'farm';
    const wood = getTileAt(state.map, 6, 5)!;
    delete wood.improvement;
    Object.assign(wood, ground, { feature: 'forest' });
    createUnit(state, 0, 'worker', 6, 5);
    bumpRevision(state);
    const done: string[] = [];
    for (let turn = 0; turn < 3; turn++) {
      const sitting = botSitting(0);
      for (let step = 0; step < 60; step++) {
        const decision = nextBotDecision(state, 0, sitting);
        if (decision === null) break;
        const command = decision.command as { type: string; improvement?: string };
        if (command.type === 'chopFeature') done.push('clear');
        if (command.type === 'buildImprovement') done.push(command.improvement!);
        if (command.type === 'endTurn' || !applyCommand(state, decision.command).ok) break;
      }
      // The next turn, without the rest of the world's.
      for (const unit of state.units) unit.movesLeft = 2;
      bumpRevision(state);
    }
    return done;
  }

  const EARLY = ['agriculture', 'mining', 'bronzeWorking'];

  it('clears it and lays a farm where the farm beats a lumber camp', () => {
    // Watered farmland with Irrigation pays more than the trees and a camp.
    expect(onForest({ freshwater: true }, [...EARLY, 'irrigation'])).toEqual(['clear', 'farm']);
    expect(onForest({ terrain: 'plains', hills: true, freshwater: true }, [...EARLY, 'irrigation'])).toEqual(['clear', 'farm']);
  });

  it('keeps the trees where a lumber camp is the better work', () => {
    // A camp improves with Engineering and Machinery, and then beats a mine and a farm.
    expect(onForest({ hills: true }, [...EARLY, 'engineering', 'machinery'])).toEqual(['lumbermill']);
    expect(onForest({ freshwater: true }, [...EARLY, 'irrigation', 'engineering', 'machinery'])).toEqual(['lumbermill']);
  });
});

describe('spreading a religion', () => {
  /** A seat with a religion its own towns follow, faith to spend, and foreign towns that do not follow it. */
  function faithful(theirs: [number, number][]): ReturnType<typeof board> {
    const set = board([[5, 5]], theirs);
    const { state, player, towns, foreign } = set;
    for (const id of ['apostle', 'inquisitor']) {
      const tech = UNIT_UNLOCK_TECH.get(id as never);
      if (tech !== undefined) player.techsResearched.push(tech);
    }
    const religion = foundReligion(state, player);
    for (const town of towns) town.followers = { [religion.id]: town.population };
    for (const town of foreign) town.population = 8;
    player.faithPool = 3000;
    bumpRevision(state);
    return set;
  }
  const apostle = (state: GameState, player: Player): Want | undefined =>
    valueContext(state, player).wants.faith.find((row) => row.label.startsWith('Apostle at '));

  it('prices an apostle by the towns it could win', () => {
    const { state, player, foreign } = faithful([[14, 5], [14, 10]]);
    const row = apostle(state, player)!;
    expect(row.worth).toBeGreaterThan(0);
    expect(foldTerms(row.terms)).toBe(row.worth);
    for (const town of foreign) expect(row.terms.some((term) => term.label.includes(town.name))).toBe(true);
  });

  it('puts the intrinsic value on every citizen the mission would win', () => {
    const { state, player } = faithful([[14, 5]]);
    const worth = (value: number): number => {
      let total = 0;
      tuned({ religion: { spreadValue: value } }, () => {
        total = missionProspects(state, player, valueContext(state, player))[0]!.worth.total;
      });
      return total;
    };
    const one = worth(2) - worth(1);
    // Eight citizens live there, and the town may grow to twice that.
    expect(one).toBeGreaterThan(4);
    expect(one).toBeLessThanOrEqual(16);
    expect(worth(3) - worth(2)).toBeCloseTo(one, 6);
  });

  it('wants no preacher past the towns that would take one', () => {
    const { state, player } = faithful([[14, 5], [14, 10]]);
    const held = createUnit(state, 0, 'apostle', 5, 5);
    bumpRevision(state);
    expect(missionsInHand(state, 0)).toBe(chargesLeft(held));
    expect(apostle(state, player)?.worth ?? 0).toBe(0);
  });

  it('sends the apostle it bought, and buys nothing worth nothing', () => {
    const { state, player } = faithful([[9, 5]]);
    const sitting = botSitting(0);
    const sent: string[] = [];
    for (let step = 0; step < 80; step++) {
      const rows = valueContext(state, player).wants.faith;
      const decision = nextBotDecision(state, 0, sitting);
      if (decision === null || decision.command.type === 'endTurn') break;
      if (decision.command.type === 'purchaseItem' && decision.command.currency === 'faith') {
        const { item } = decision.command;
        const label = (item as { id: string }).id;
        sent.push(`buy ${label}`);
        expect(rows.filter((row) => row.worth > 0).length).toBeGreaterThan(0);
      } else if (decision.command.type === 'openMission') sent.push('openMission');
      if (!applyCommand(state, decision.command).ok) break;
    }
    expect(sent).toContain('buy apostle');
  });

  it('purges the town of ours that another faith holds', () => {
    const { state, player, towns } = faithful([[14, 5]]);
    const other = foundReligion(state, playerById(state, 1)!);
    towns[0]!.population = 6;
    towns[0]!.followers = { [other.id]: 5 };
    const piece = createUnit(state, 0, 'inquisitor', 6, 5);
    player.faithPool = 0;
    bumpRevision(state);
    const sitting = botSitting(0);
    const sent: string[] = [];
    for (let step = 0; step < 60; step++) {
      const decision = nextBotDecision(state, 0, sitting);
      if (decision === null || decision.command.type === 'endTurn') break;
      if ('unitId' in decision.command && decision.command.unitId === piece.id) sent.push(decision.command.type);
      if (!applyCommand(state, decision.command).ok) break;
    }
    expect(sent).toContain('purge');
    expect(towns[0]!.followers?.[other.id] ?? 0).toBe(0);
  });
});

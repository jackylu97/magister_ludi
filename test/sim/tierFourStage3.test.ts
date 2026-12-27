/**
 * **The Tier IV build, group 3** (`docs/plans/tier-four-build-2026-12-27.md`).
 *
 * These cards needed a new count, a new fact or a new rule: the copies of one
 * luxury, the Symposiums held, the citizens at the end of a route, the kills of
 * bought units, two prices of a technology, chairs for large towns, a wider aura,
 * a stronger religion, a second pay from an alliance, an ally's patron bonuses
 * and mountains that are manufactories.
 */
import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { scoreEffects } from '../../src/ai/value';
import { allianceGain } from '../../src/sim/alliancePay';
import { claimTile, foundCityAt, holdProject, projectCost, refreshCityDerived } from '../../src/sim/cities';
import { applyCombat, generalAuraLines } from '../../src/sim/combat';
import type { IndependentId } from '../../src/sim/independentData';
import { raiseImprovement } from '../../src/sim/map';
import { missionOpenTurns, missionWage } from '../../src/sim/missions';
import { openPact } from '../../src/sim/pacts';
import { answerPactAt } from '../../src/sim/pactVerbs';
import {
  ALTAR_LINE,
  RESISTED_LINE,
  STRONGER_LINE,
  explainPressure,
  explainPressureBySource,
} from '../../src/sim/religion';
import { explainRouteOwnerYieldBetween } from '../../src/sim/routeYields';
import { RULES } from '../../src/sim/rulesData';
import {
  type City, type GameState, addBuilding, bumpRevision, captureUnit, createUnit, playerById,
} from '../../src/sim/state';
import { describeCard, explainCardCityYields, explainCardPercentYields, stripRefs } from '../../src/sim/statecraft';
import { anyCardDef, cardExtraChairs, countOf, liveEffects } from '../../src/sim/statecraft/evaluator';
import { settleCountedChairs } from '../../src/sim/statecraft/council';
import type { CardPaysEffect, DoctrineId, OrderId } from '../../src/sim/statecraftData';
import { explainTechCost, foldTechCost } from '../../src/sim/tech';
import { openWar } from '../../src/sim/wars';
import { cityContext, explainTileYield, foldTile } from '../../src/sim/yields/hex';
import { at, bareState } from './improvementHelpers';

type Voice = 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';

function slot(state: GameState, id: string, owner = 0): void {
  const sc = playerById(state, owner)!.statecraft;
  sc.orders.push(id as OrderId);
  sc.slots.push({ card: id as OrderId, sealedUntil: state.turn });
  bumpRevision(state);
}

function hold(state: GameState, id: string, owner = 0): void {
  playerById(state, owner)!.statecraft.doctrines.push(id as DoctrineId);
  bumpRevision(state);
}

function resize(state: GameState, city: City, population: number): void {
  city.population = population;
  city.largestSize = Math.max(city.largestSize ?? 0, population);
  refreshCityDerived(state, city);
  bumpRevision(state);
}

function town(state: GameState, col: number, row: number, population = 4, owner = 0): City {
  const city = foundCityAt(state, owner, at(state, col, row));
  resize(state, city, population);
  city.queue = [];
  return city;
}

function pays(state: GameState, city: City, card: string, voice: Voice): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

/** Two seats at peace on a plain board. */
function quiet(width = 30): GameState {
  const state = bareState(width, 12);
  state.wars = [];
  return state;
}

function ally(state: GameState, type: string, a = 0, b = 1): void {
  openPact(state, a, b).alliance = type as never;
  bumpRevision(state);
}

/** A religion of seat 0 with its holy site in this town. */
function religion(state: GameState, city: City): number {
  raiseImprovement(at(state, city.col, city.row), 'holySite' as never, state.turn);
  state.religions.push({
    id: state.religions.length, founderId: 0, name: 'The Testament', pantheon: [], follower: [], enhancer: [],
    foundedTurn: state.turn, holySite: { col: city.col, row: city.row },
  } as never);
  const id = state.religions.length - 1;
  city.followers = { [id]: city.population };
  bumpRevision(state);
  return id;
}

describe('counts', () => {
  it('The Plantation Isles counts the copies of the one luxury you hold most of', () => {
    const state = quiet();
    const capital = town(state, 5, 5, 6);
    const second = town(state, 14, 5);
    slot(state, 'thePlantationIsles');
    const plant = (col: number, row: number, resource: string): void => {
      const tile = at(state, col, row);
      claimTile(state, capital, tile);
      tile.resource = resource as never;
      raiseImprovement(tile, 'plantation', state.turn);
      bumpRevision(state);
    };
    const shown = (city: City, voice: string): number =>
      explainCardPercentYields(state, city)
        .filter((line) => line.card === 'thePlantationIsles' && line.yield === voice)
        .reduce((sum, line) => sum + line.percent, 0);
    expect(shown(capital, 'gold')).toBe(0);
    plant(5, 4, 'wine');
    plant(4, 5, 'cotton');
    // Two kinds of one copy each: the largest number is one.
    expect(shown(capital, 'gold')).toBe(4);
    plant(6, 5, 'wine');
    expect([shown(capital, 'gold'), shown(capital, 'production')]).toEqual([8, 8]);
    expect(shown(second, 'gold')).toBe(0);
  });

  it('The Annals of the School counts every Symposium since the start of the game', () => {
    const state = quiet();
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    const cost = (id: 'symposium' | 'festival') => projectCost(state, 0, id);
    // Held before the card was seated.
    holdProject(state, second, 'symposium', cost('symposium'), 0);
    holdProject(state, second, 'festival', cost('festival'), 0);
    slot(state, 'theAnnalsOfTheSchool');
    expect(playerById(state, 0)!.projectsHeld).toEqual({ symposium: 1, festival: 1 });
    expect(pays(state, capital, 'theAnnalsOfTheSchool', 'culture')).toBe(4);
    holdProject(state, capital, 'symposium', cost('symposium'), 0);
    bumpRevision(state);
    expect(pays(state, capital, 'theAnnalsOfTheSchool', 'culture')).toBe(8);
    expect(pays(state, second, 'theAnnalsOfTheSchool', 'culture')).toBe(0);
  });

  it('The Leipzig Fairs pays each route 1 gold for two citizens at its end, rounded down', () => {
    const state = quiet();
    const from = town(state, 3, 5);
    const abroad = town(state, 16, 5, 7, 1);
    const home = town(state, 10, 8, 7);
    slot(state, 'theLeipzigFairs');
    const paid = (to: City): number =>
      explainRouteOwnerYieldBetween(state, from, to, 'land')
        .filter((line) => line.card === 'theLeipzigFairs')
        .reduce((sum, line) => sum + line.gold, 0);
    expect([paid(abroad), paid(home)]).toEqual([3, 3]);
    resize(state, abroad, 8);
    expect(paid(abroad)).toBe(4);
    // The Lustrum doubles your own citizens for your cards, and nobody else's.
    slot(state, 'theLustrum');
    expect([paid(abroad), paid(home)]).toEqual([4, 7]);
    const count: CardPaysEffect = { kind: 'pays', where: 'route', basis: 'count', count: 'destinationCitizens', gold: 1 };
    expect(countOf(state, 0, 'theLeipzigFairs' as OrderId, count)).toBe(0);
  });
});

describe('The Condottieri', () => {
  /** The gold seat 0 gains when this kind of unit kills a wounded warrior. */
  function bounty(kind: 'bought' | 'trained' | 'captured'): number {
    const state = bareState();
    town(state, 2, 2);
    openWar(state, 0, 1);
    slot(state, 'theCondottieri');
    const unit = createUnit(state, kind === 'captured' ? 1 : 0, 'swordsman', 8, 5);
    if (kind !== 'trained') unit.bought = true;
    if (kind === 'captured') {
      captureUnit(state, unit, 0);
      unit.movesLeft = 30;
    }
    const foe = createUnit(state, 1, 'warrior', 9, 5);
    foe.hp = 1;
    bumpRevision(state);
    const gold = playerById(state, 0)!.gold;
    expect(applyCombat(state, unit.id, { col: 9, row: 5 }).ok).toBe(true);
    expect(state.units).not.toContain(foe);
    return playerById(state, 0)!.gold - gold;
  }

  it('pays ten times the dead unit’s strength for a bought unit, and nothing for another', () => {
    const paid = bounty('bought') - bounty('trained');
    expect(paid).toBeGreaterThan(0);
    expect(paid % 10).toBe(0);
    expect(bounty('captured')).toBe(bounty('trained'));
  });
});

describe('the price of a technology', () => {
  const TECH = 'bronzeWorking';
  const price = (state: GameState): number => foldTechCost(explainTechCost(state, playerById(state, 0)!, TECH));

  function board(): GameState {
    const state = quiet();
    const mine = town(state, 5, 5);
    const theirs = town(state, 14, 5, 4, 1);
    playerById(state, 0)!.techsResearched = [];
    playerById(state, 1)!.techsResearched = [TECH];
    const trader = createUnit(state, 0, 'trader', 5, 5);
    trader.trade = { from: mine.id, to: theirs.id, outbound: true };
    bumpRevision(state);
    return state;
  }

  it('The Foreign Correspondents takes 30% more science toward what a trading partner knows', () => {
    const state = board();
    const plain = price(state);
    slot(state, 'theForeignCorrespondents');
    expect(price(state)).toBe(Math.ceil((plain * 100) / 130));
    state.units = [];
    bumpRevision(state);
    expect(price(state)).toBe(plain);
  });

  it('adds to a learning alliance, and the two divide the price once', () => {
    const state = board();
    const plain = price(state);
    slot(state, 'theForeignCorrespondents');
    ally(state, 'learning');
    expect(price(state)).toBe(Math.ceil((plain * 100) / 155));
    const lines = explainTechCost(state, playerById(state, 0)!, TECH).filter((line) => line.source.includes('% science'));
    expect(lines).toHaveLength(2);
    slot(state, 'theGrandAlliance');
    expect(price(state)).toBe(Math.ceil((plain * 100) / 180));
  });
});

describe('The Grand Alliance', () => {
  it('doubles the pay of its holder alone, and doubles the extra pay of a mission', () => {
    const state = quiet();
    const mine = town(state, 5, 5);
    const theirs = town(state, 14, 5, 4, 1);
    const trader = createUnit(state, 0, 'trader', 5, 5);
    trader.trade = { from: mine.id, to: theirs.id, outbound: true };
    ally(state, 'trade');
    const before = [allianceGain(state, 0, 1, 'trade').gold, allianceGain(state, 1, 0, 'trade').gold];
    expect(before[0]).toBeGreaterThan(0);
    slot(state, 'theGrandAlliance');
    expect(allianceGain(state, 0, 1, 'trade').gold).toBe(before[0]! * 2);
    expect(allianceGain(state, 1, 0, 'trade').gold).toBe(before[1]);
    const plain = missionWage(state, 0, theirs);
    state.pacts[0]!.alliance = 'faith';
    bumpRevision(state);
    expect(missionWage(state, 0, theirs).faith).toBe(plain.faith * (2 * RULES.pacts.faithMissionMultiple - 1));
  });
});

describe('The Mandarinate', () => {
  it('opens a Wildcard chair for each town of 25 citizens, and closes it when a town shrinks', () => {
    const state = quiet();
    const city = town(state, 5, 5, 24);
    const sc = playerById(state, 0)!.statecraft;
    settleCountedChairs(state);
    const chairs = sc.slots.length;
    hold(state, 'theMandarinate');
    settleCountedChairs(state);
    expect(sc.slots).toHaveLength(chairs);
    resize(state, city, 25);
    settleCountedChairs(state);
    expect(cardExtraChairs(state, 0, 'wildcard')).toBe(1);
    expect(sc.slots).toHaveLength(chairs + 1);
    const card = 'theLeipzigFairs' as OrderId;
    // Every chair is full, so the card in the last one has nowhere else to go.
    const fill = ['theCondottieri', 'thePlantationIsles', 'theAnnalsOfTheSchool', 'theHallOfWorthies', 'theOmmegang'] as OrderId[];
    for (let i = 0; i < sc.slots.length - 1; i++) {
      const id = fill[i]!;
      if (!sc.orders.includes(id)) sc.orders.push(id);
      sc.slots[i] = { card: id, sealedUntil: state.turn };
    }
    sc.orders.push(card);
    sc.slots[sc.slots.length - 1] = { card, sealedUntil: state.turn };
    bumpRevision(state);
    resize(state, city, 24);
    settleCountedChairs(state);
    expect(sc.slots).toHaveLength(chairs);
    expect(sc.orders).toContain(card);
  });

  it('counts a town of 13 as 26 under The Lustrum', () => {
    const state = quiet();
    town(state, 5, 5, 13);
    hold(state, 'theMandarinate');
    expect(cardExtraChairs(state, 0, 'wildcard')).toBe(0);
    slot(state, 'theLustrum');
    expect(cardExtraChairs(state, 0, 'wildcard')).toBe(1);
  });
});

describe('The Marshals of the Empire', () => {
  it('adds 4 strength to the aura and one hex to its reach', () => {
    const state = quiet();
    const range = RULES.greatPeople.generalAuraRange;
    const soldier = createUnit(state, 0, 'warrior', 3, 5);
    const general = createUnit(state, 0, 'greatPerson', 3 + range + 1, 5, 'hannibal');
    const aura = (): number => generalAuraLines(state, soldier).reduce((sum, line) => sum + line.amount, 0);
    expect(aura()).toBe(0);
    hold(state, 'theMarshalsOfTheEmpire');
    expect(aura()).toBe(RULES.greatPeople.generalAuraStrength + 4);
    general.col += 1;
    bumpRevision(state);
    expect(aura()).toBe(0);
  });
});

describe('The Apostolic Camera', () => {
  it('doubles the sum of the religion’s lines once, before the town resists', () => {
    const state = quiet();
    const holy = town(state, 5, 5, 6);
    const near = town(state, 9, 5, 6, 1);
    const id = religion(state, holy);
    const read = () => explainPressure(state, near).filter((line) => line.religion === id);
    const base = (): number =>
      read().filter((line) => ![RESISTED_LINE, ALTAR_LINE, STRONGER_LINE].includes(line.source)).reduce((sum, line) => sum + line.amount, 0);
    const before = base();
    const total = read().reduce((sum, line) => sum + line.amount, 0);
    expect(before).toBeGreaterThan(0);
    hold(state, 'theApostolicCamera');
    expect(base()).toBe(before);
    expect(read().filter((line) => line.source === STRONGER_LINE).map((line) => line.amount)).toEqual([before]);
    expect(read().reduce((sum, line) => sum + line.amount, 0)).toBe(total * 2);
    // The list split by source town has the same total.
    const parts = explainPressureBySource(state, near).filter((line) => line.religion === id);
    expect(parts.reduce((sum, line) => sum + line.amount, 0)).toBe(total * 2);
  });

  it('halves the turns a new mission takes, rounded up', () => {
    const state = quiet();
    town(state, 5, 5);
    const before = missionOpenTurns(state, 0);
    hold(state, 'theApostolicCamera');
    expect(missionOpenTurns(state, 0)).toBe(Math.ceil(before / 2));
    expect(missionOpenTurns(state, 1)).toBe(before);
  });
});

describe('The Concert of Europe', () => {
  function court(state: GameState, row: string, patron: number): void {
    (state.independents ??= []).push({ seat: 1, cityId: -1, row: row as IndependentId, age: 1, patron, courts: [] });
    bumpRevision(state);
  }
  const bonuses = (state: GameState, seat: number): string[] =>
    liveEffects(state, seat).map((entry) => entry.card as string).filter((card) => ['khiva', 'siena', 'kyoto'].includes(card));

  it('gains an ally’s patron bonuses, and a friend’s not', () => {
    const state = quiet();
    town(state, 5, 5);
    court(state, 'khiva', 1);
    court(state, 'siena', 0);
    hold(state, 'theConcertOfEurope');
    expect(bonuses(state, 0)).toEqual(['siena']);
    openPact(state, 0, 1);
    bumpRevision(state);
    expect(bonuses(state, 0)).toEqual(['siena']);
    state.pacts[0]!.alliance = 'defence';
    bumpRevision(state);
    expect(bonuses(state, 0)).toEqual(['siena', 'khiva']);
    expect(bonuses(state, 1)).toEqual(['khiva']);
  });

  it('starts in the command that agrees the alliance', () => {
    const state = quiet();
    town(state, 5, 5);
    town(state, 14, 5, 4, 1);
    court(state, 'khiva', 1);
    hold(state, 'theConcertOfEurope');
    openPact(state, 0, 1).sinceTurn = state.turn - 100;
    state.pactProposals = [{ by: 1, to: 0, ask: 'trade', untilTurn: state.turn + 5 }];
    bumpRevision(state);
    expect(bonuses(state, 0)).toEqual([]);
    answerPactAt(state, 0, 1, true);
    expect(bonuses(state, 0)).toEqual(['khiva']);
  });

  it('works for two allies who both hold it, each bonus once', () => {
    const state = quiet();
    town(state, 5, 5);
    town(state, 14, 5, 4, 1);
    court(state, 'khiva', 1);
    court(state, 'siena', 0);
    hold(state, 'theConcertOfEurope', 0);
    hold(state, 'theConcertOfEurope', 1);
    ally(state, 'trade');
    expect(bonuses(state, 0)).toEqual(['siena', 'khiva']);
    expect(bonuses(state, 1)).toEqual(['khiva', 'siena']);
  });
});

describe('The High Towns', () => {
  function peaks(): { state: GameState; city: City } {
    const state = quiet();
    const city = town(state, 5, 5, 6);
    for (const [col, row] of [[5, 4], [6, 5]] as const) {
      claimTile(state, city, at(state, col, row));
    }
    at(state, 5, 4).terrain = 'mountain';
    raiseImprovement(at(state, 6, 5), 'manufactory', state.turn);
    bumpRevision(state);
    return { state, city };
  }
  const worth = (state: GameState, city: City, col: number, row: number) =>
    foldTile(at(state, col, row), cityContext(state, city));

  it('pays a mountain what a manufactory pays, with the technologies that raise one', () => {
    const { state, city } = peaks();
    const player = playerById(state, 0)!;
    const upgrades = ['philosophy', 'education'];
    player.techsResearched = player.techsResearched.filter((tech) => !upgrades.includes(tech));
    bumpRevision(state);
    const bare = worth(state, city, 5, 4).production;
    hold(state, 'theHighTowns');
    expect(worth(state, city, 5, 4).production).toBe(bare + 4);
    player.techsResearched.push('philosophy');
    bumpRevision(state);
    expect(worth(state, city, 5, 4).production).toBe(bare + 6);
    const lines = explainTileYield(at(state, 5, 4), cityContext(state, city)).filter((line) => line.card === 'theHighTowns');
    expect(lines).toHaveLength(2);
    // Its owner alone.
    expect(foldTile(at(state, 5, 4)).production).toBe(bare);
  });

  it('lets The Cathedral Lodges double the mountain, as it doubles a manufactory', () => {
    const { state, city } = peaks();
    hold(state, 'theHighTowns');
    const before = worth(state, city, 5, 4).production;
    hold(state, 'theCathedralLodges');
    expect(worth(state, city, 5, 4).production).toBe(before * 2);
  });

  it('leaves the mountain unimproved, and stops outside your borders', () => {
    const { state, city } = peaks();
    hold(state, 'theHighTowns');
    hold(state, 'theCathedralLodges');
    expect(at(state, 5, 4).improvement).toBeUndefined();
    const far = at(state, 20, 5);
    far.terrain = 'mountain';
    bumpRevision(state);
    const lines = explainTileYield(far, cityContext(state, city)).filter((line) => line.card === 'theCathedralLodges');
    expect(lines).toEqual([]);
  });
});

describe('the words and the bots', () => {
  it('gives each card of the group clean words and a finite price', () => {
    const state = quiet();
    const city = town(state, 5, 5, 6);
    addBuilding(state, city, 'library');
    bumpRevision(state);
    const ctx = valueContext(state, playerById(state, 0)!);
    for (const id of [
      'thePlantationIsles', 'theAnnalsOfTheSchool', 'theLeipzigFairs', 'theCondottieri', 'theForeignCorrespondents',
      'theGrandAlliance', 'theMandarinate', 'theMarshalsOfTheEmpire', 'theApostolicCamera', 'theConcertOfEurope', 'theHighTowns',
    ] as (OrderId | DoctrineId)[]) {
      const words = describeCard(id).map((clause) => stripRefs(clause.text)).join(' ');
      expect(words.length, id).toBeGreaterThan(0);
      expect(words, id).not.toMatch(/undefined|NaN|\[\[/);
      expect(Number.isFinite(scoreEffects(anyCardDef(id).effects ?? [], ctx)), id).toBe(true);
    }
  });
});

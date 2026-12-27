/**
 * **The Tier IV build, group 4** (`docs/plans/tier-four-build-2026-12-27.md`):
 * the cards that give something at a moment. A technology, a project, a sum of
 * gold, a building, a capture, a turn of the calendar and a war each start one.
 *
 * Several of these gifts can start each other, so each chain has a test that it
 * ends. The first block checks that The Concert of Europe stops when the pact
 * or the patronage behind it ends.
 */
import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { scoreEffects } from '../../src/ai/value';
import {
  type ProjectCompletionReport,
  completeProject,
  countsAsProject,
  projectBurstHere,
  projectCost,
  projectReports,
  realiseItem,
  refreshCityDerived,
  foundCityAt,
  holdProject,
  settleProductionWindfall,
} from '../../src/sim/cities';
import { applyCombat } from '../../src/sim/combat';
import { applyCommand } from '../../src/sim/commands';
import { commissionFigure } from '../../src/sim/commissions';
import { declareWarAt } from '../../src/sim/diplomacy';
import { settleFreshPayouts } from '../../src/sim/freshPayouts';
import { beginProjection } from '../../src/sim/greatWork';
import type { IndependentId } from '../../src/sim/independentData';
import { envoysIn, spurnTown } from '../../src/sim/independents';
import { openPact } from '../../src/sim/pacts';
import {
  type City, type GameState, type Player, type QueueItem,
  addBuilding, bumpRevision, citiesOf, createUnit, playerById, spendGold,
} from '../../src/sim/state';
import { describeCard, stripRefs } from '../../src/sim/statecraft';
import {
  anyCardDef, liveEffects, payWindfallGrants, runPeriodicBoons, windfallPayout,
} from '../../src/sim/statecraft/evaluator';
import { type DoctrineId, type OrderId, orderDef } from '../../src/sim/statecraftData';
import { explainTechCost, foldTechCost, settleResearchWindfall } from '../../src/sim/tech';
import type { TechId } from '../../src/sim/techData';
import { END_OF_TURN_PHASES, emptyTurnReport } from '../../src/sim/turn';
import { writeEstablishedPost } from '../../src/sim/trade';
import { at, bareState } from './improvementHelpers';

const seat = (state: GameState, id = 0): Player => playerById(state, id)!;

function slot(state: GameState, id: string, owner = 0): void {
  const sc = seat(state, owner).statecraft;
  sc.orders.push(id as OrderId);
  sc.slots.push({ card: id as OrderId, sealedUntil: state.turn });
  bumpRevision(state);
}

function hold(state: GameState, id: string, owner = 0): void {
  seat(state, owner).statecraft.doctrines.push(id as DoctrineId);
  bumpRevision(state);
}

function town(state: GameState, col: number, row: number, population = 4, owner = 0): City {
  const city = foundCityAt(state, owner, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** Two seats at peace on a plain board. */
function quiet(width = 30): GameState {
  const state = bareState(width, 12);
  state.wars = [];
  return state;
}

/** Aims seat 0 at these technologies, unlearnt first. Nothing is banked. */
function aim(state: GameState, ...techs: TechId[]): void {
  const player = seat(state);
  player.techsResearched = player.techsResearched.filter((id) => !techs.includes(id));
  player.researching = techs[0]!;
  player.researchQueue = techs.slice(1);
  player.sciencePool = 0;
  bumpRevision(state);
}

/** Completes the current technology, and settles what waits for the end of the command. */
function learn(state: GameState): void {
  seat(state).sciencePool = 100_000;
  bumpRevision(state);
  settleResearchWindfall(state, seat(state));
  settleFreshPayouts(state);
}

const running = (city: City, id: string): number[] =>
  (city.timed ?? []).filter((entry) => entry.card === id).map((entry) => entry.expiresTurn);

const project = (id: string): QueueItem => ({ kind: 'project', id }) as QueueItem;
const building = (id: string): QueueItem => ({ kind: 'building', id }) as QueueItem;
const phase = (state: GameState, name: string) => {
  const report = emptyTurnReport();
  END_OF_TURN_PHASES.find((entry) => entry.name === name)!.run(state, report);
  return report;
};

describe('The Concert of Europe stops at once', () => {
  function concert(): GameState {
    const state = quiet();
    town(state, 5, 5);
    town(state, 20, 5, 4, 1);
    (state.independents ??= []).push(
      { seat: 1, cityId: -1, row: 'khiva' as IndependentId, age: 1, patron: 1, courts: [{ by: 1, quests: 3 }] } as never,
    );
    hold(state, 'theConcertOfEurope');
    openPact(state, 0, 1).alliance = 'learning' as never;
    bumpRevision(state);
    expect(bonus(state)).toBe(true);
    return state;
  }
  /** Read twice, so a kept answer that went stale is caught. */
  const bonus = (state: GameState): boolean =>
    liveEffects(state, 0).some((entry) => (entry.card as string) === 'khiva');

  it('when the alliance runs out', () => {
    const state = concert();
    state.pacts[0]!.notice = [1];
    state.turn = state.pacts[0]!.untilTurn;
    expect(bonus(state)).toBe(true);
    const report = phase(state, 'settleDiplomacy');
    expect(report.pactsEnded).toHaveLength(1);
    expect(bonus(state)).toBe(false);
  });

  it('when a Projection ends the alliance', () => {
    const state = concert();
    beginProjection(state, seat(state, 1), citiesOf(state, 1)[0]!.id);
    expect(state.pacts).toHaveLength(0);
    expect(bonus(state)).toBe(false);
  });

  it('and a war cannot end it, because an ally cannot be attacked', () => {
    const state = concert();
    const before = JSON.stringify(state);
    expect(applyCommand(state, { type: 'declareWar', playerId: 1, targetId: 0 }).ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
    expect(bonus(state)).toBe(true);
  });

  it('when the ally loses the patronage', () => {
    const state = concert();
    spurnTown(state, 1, 1);
    expect(state.independents![0]!.patron).toBeUndefined();
    expect(bonus(state)).toBe(false);
  });
});

describe('The Court of Rudolf II', () => {
  function court() {
    const state = quiet();
    const [school, plain] = [town(state, 5, 5, 6), town(state, 14, 5, 6)];
    const hex = at(state, 5, 4);
    hex.improvement = 'academy' as never;
    school.workedTiles = [{ col: 5, row: 4 }] as never;
    school.lockedTiles = [{ col: 5, row: 4 }] as never;
    hold(state, 'theCourtOfRudolf');
    aim(state, 'education', 'machinery');
    refreshCityDerived(state, school);
    bumpRevision(state);
    return { state, school, plain };
  }

  it('starts a Symposium in each town that works an Academy, and pays no science', () => {
    const { state, school, plain } = court();
    seat(state).researchQueue = [];
    learn(state);
    expect(seat(state).techsResearched).toContain('education');
    expect(running(school, 'symposium').length).toBeGreaterThan(0);
    expect(running(plain, 'symposium')).toEqual([]);
    // Not held: The Annals of the School does not count it.
    expect(seat(state).projectsHeld?.symposium ?? 0).toBe(0);
  });

  it('starts the turns again with the next technology, and never stacks', () => {
    const { state, school } = court();
    seat(state).researchQueue = [];
    learn(state);
    const first = running(school, 'symposium');
    state.turn += 3;
    aim(state, 'banking');
    learn(state);
    expect(running(school, 'symposium')).toEqual(first.map((turn) => turn + 3));
  });

  it('ends for a chain of technologies in one settlement', () => {
    const { state, school } = court();
    learn(state);
    expect(seat(state).techsResearched).toEqual(expect.arrayContaining(['education', 'machinery']));
    expect(seat(state).researching).toBeNull();
    expect(running(school, 'symposium').every((turn) => turn === running(school, 'symposium')[0])).toBe(true);
  });
});

describe('The Registan', () => {
  function registan() {
    const state = quiet();
    const [marvel, plain] = [town(state, 5, 5, 6), town(state, 14, 5, 6)];
    addBuilding(state, marvel, 'notreDame');
    addBuilding(state, plain, 'greatLibrary');
    slot(state, 'theRegistan');
    return { state, marvel, plain };
  }

  it('finishes the front item of a town with a wonder of the fourth age, and one only', () => {
    const { state, marvel, plain } = registan();
    aim(state, 'education');
    marvel.queue = [building('market'), building('library')];
    plain.queue = [building('market')];
    learn(state);
    expect(marvel.buildings).toContain('market');
    expect(marvel.queue).toEqual([building('library')]);
    // A wonder of the third age is not enough.
    expect(plain.buildings).not.toContain('market');
    // The player sees the payout and what it finished.
    const shown = seat(state).statecraft.payouts!.filter((entry) => entry.card === 'theRegistan');
    expect(shown).toHaveLength(1);
    expect(shown[0]!.yield).toBe('production');
    expect(shown[0]!.finished).toMatchObject({ kind: 'build' });
    expect(seat(state).statecraft.queueFinishes).toBeUndefined();
  });

  it('finishes no wonder, no Great Work and nothing in an empty queue', () => {
    for (const queue of [[building('alhambra'), building('market')], [project('greatWork')], []]) {
      const { state, marvel } = registan();
      aim(state, 'banking');
      marvel.queue = [...queue];
      learn(state);
      expect(marvel.queue).toEqual(queue);
      expect(marvel.buildings).not.toContain('market');
    }
  });

  it('ends when the item is a Symposium whose science completes another technology', () => {
    const { state, marvel } = registan();
    aim(state, 'education', 'machinery', 'steel');
    marvel.queue = [project('symposium'), project('symposium'), building('market')];
    const player = seat(state);
    const price = (tech: TechId) => foldTechCost(explainTechCost(state, player, tech));
    // The pool pays for the first technology alone. The second lacks one point,
    // which the science of the first Symposium supplies.
    player.techProgress = { machinery: price('machinery') - 1 };
    player.sciencePool = price('education');
    bumpRevision(state);
    settleResearchWindfall(state, player);
    expect(player.researching).toBe('machinery');
    expect(marvel.queue).toHaveLength(3);
    settleFreshPayouts(state);
    // Two technologies, so two items. The second Symposium's science does not pay
    // for a third technology, and the chain stops there.
    expect(player.researching).toBe('steel');
    expect(player.projectsHeld).toEqual({ symposium: 2 });
    expect(marvel.queue).toEqual([building('market')]);
    expect(player.statecraft.queueFinishes).toBeUndefined();
    settleFreshPayouts(state);
    expect(marvel.queue).toEqual([building('market')]);
  });

  it('finishes each item once when a town’s own production completes the technology', () => {
    const { state, marvel } = registan();
    aim(state, 'education');
    // One point short, so the first Symposium's science completes the technology.
    seat(state).sciencePool = foldTechCost(explainTechCost(state, seat(state), 'education')) - 1;
    marvel.queue = [project('symposium'), building('market'), building('library')];
    marvel.hammerBasket = projectCost(state, 0, 'symposium');
    settleProductionWindfall(state, marvel);
    settleFreshPayouts(state);
    expect(seat(state).techsResearched).toContain('education');
    expect(marvel.buildings).toContain('market');
    expect(marvel.queue).toEqual([building('library')]);
  });
});

describe('The Academy of Secrets', () => {
  const finish = (state: GameState, city: City, id: 'festival' | 'symposium' | 'fair'): ProjectCompletionReport[] =>
    projectReports(completeProject(state, city, id as never, projectCost(state, 0, id as never)));

  it('pays both projects for one Festival, and for one Symposium', () => {
    for (const [built, twin] of [['festival', 'symposium'], ['symposium', 'festival']] as const) {
      const state = quiet();
      const city = town(state, 5, 5, 6);
      slot(state, 'theAcademyOfSecrets');
      const player = seat(state);
      const cost = projectCost(state, 0, built);
      const reports = finish(state, city, built);
      expect(reports.map((report) => report.project)).toEqual([built, twin]);
      for (const report of reports) {
        expect(report.burst).toEqual(projectBurstHere(state, 0, report.project, cost));
        expect(report.renown.amount).toBeGreaterThan(0);
        expect(running(city, report.project).length).toBeGreaterThan(0);
      }
      expect(player.projectsHeld).toEqual({ festival: 1, symposium: 1 });
      // One project built, not two.
      expect(player.projectsCompleted).toBe(1);
    }
  });

  it('leaves other projects, other empires and a great person’s Festival alone', () => {
    const state = quiet();
    const city = town(state, 5, 5, 6);
    slot(state, 'theAcademyOfSecrets');
    expect(finish(state, city, 'fair')).toHaveLength(1);
    expect(countsAsProject(state, 1, 'festival')).toBeUndefined();
    holdProject(state, city, 'festival', projectCost(state, 0, 'festival'), 0);
    expect(seat(state).projectsHeld?.symposium).toBeUndefined();
  });

  it('pays The Crowned Poets for a Festival, once', () => {
    const paid = (cards: string[], built: 'festival' | 'symposium'): number[] => {
      const state = quiet();
      const city = town(state, 5, 5, 6);
      for (const card of cards) slot(state, card);
      finish(state, city, built);
      return (seat(state).statecraft.payouts ?? [])
        .filter((entry) => entry.card === 'theCrownedPoets' && entry.yield === 'culture')
        .map((entry) => entry.amount);
    };
    const share = paid(['theCrownedPoets'], 'symposium');
    expect(share).toHaveLength(1);
    expect(paid(['theCrownedPoets'], 'festival')).toEqual([]);
    expect(paid(['theCrownedPoets', 'theAcademyOfSecrets'], 'festival')).toEqual(share);
    expect(paid(['theCrownedPoets', 'theAcademyOfSecrets'], 'symposium')).toEqual(share);
  });

  it('ends with The Registan and The Court of Rudolf II beside it', () => {
    const state = quiet();
    const city = town(state, 5, 5, 6);
    addBuilding(state, city, 'notreDame');
    slot(state, 'theAcademyOfSecrets');
    slot(state, 'theRegistan');
    hold(state, 'theCourtOfRudolf');
    aim(state, 'education', 'machinery');
    city.queue = [project('festival'), project('festival'), project('festival')];
    learn(state);
    expect(seat(state).projectsHeld!.festival).toBe(2);
    expect(seat(state).projectsHeld!.symposium).toBe(2);
    expect(city.queue).toEqual([project('festival')]);
  });
});

describe('The Welser House', () => {
  function house(): GameState {
    const state = quiet();
    town(state, 5, 5, 6);
    seat(state).gold = 100_000;
    // Gold spent before the Doctrine does not count.
    spendGold(state, seat(state), 4_999);
    hold(state, 'theWelserHouse');
    settleFreshPayouts(state);
    return state;
  }
  const merchants = (state: GameState): number =>
    (seat(state).greatPersonOffer === undefined ? 0 : 1) + (seat(state).statecraft.waitingGreatPersonFamilies?.length ?? 0);

  it('calls a great merchant at each 5,000 gold, counted from the day of the Doctrine', () => {
    const state = house();
    expect(merchants(state)).toBe(0);
    spendGold(state, seat(state), 4_999);
    settleFreshPayouts(state);
    expect(merchants(state)).toBe(0);
    spendGold(state, seat(state), 1);
    settleFreshPayouts(state);
    expect(merchants(state)).toBe(1);
    // Asked again, it pays nothing more.
    settleFreshPayouts(state);
    expect(merchants(state)).toBe(1);
  });

  it('calls three for 15,000 gold at once, and then stops', () => {
    const state = house();
    spendGold(state, seat(state), 15_000);
    settleFreshPayouts(state);
    settleFreshPayouts(state);
    expect(merchants(state)).toBe(3);
    expect(seat(state).statecraft.waitingGreatPersonFamilies).toEqual(['merchant', 'merchant']);
    expect(seat(state).merchantLedger).toEqual({ from: 4_999, called: 3 });
  });

  it('forgets the count with the Doctrine, and starts it again', () => {
    const state = house();
    spendGold(state, seat(state), 3_000);
    seat(state).statecraft.doctrines = [];
    bumpRevision(state);
    settleFreshPayouts(state);
    expect('merchantLedger' in seat(state)).toBe(false);
    hold(state, 'theWelserHouse');
    settleFreshPayouts(state);
    expect(seat(state).merchantLedger).toEqual({ from: 7_999, called: 0 });
  });
});

describe('The Inward Roads', () => {
  function roads() {
    const state = quiet(40);
    const capital = town(state, 3, 5, 12);
    const small = town(state, 10, 5, 9);
    const large = town(state, 17, 5, 10);
    const apart = town(state, 30, 5, 5);
    writeEstablishedPost(state, small, 0);
    writeEstablishedPost(state, large, 0);
    hold(state, 'theInwardRoads');
    return { state, capital, small, large, apart };
  }
  const build = (state: GameState, city: City, id: string) =>
    realiseItem(state, city, { kind: 'building', id: id as never }, { fromProduction: true });

  it('raises the building in a connected town of nine or fewer citizens', () => {
    const { state, capital, small, large, apart } = roads();
    build(state, capital, 'library');
    expect([small, large, apart].map((city) => city.buildings.includes('library'))).toEqual([true, false, false]);
    expect(small.buildingTurns?.library).toBe(state.turn);
  });

  it('does nothing for another town’s building, a free building or a wonder', () => {
    const { state, capital, small } = roads();
    build(state, small, 'market');
    realiseItem(state, capital, { kind: 'building', id: 'library' });
    build(state, capital, 'notreDame');
    expect(capital.buildings).not.toContain('market');
    expect(small.buildings).not.toContain('library');
    expect(small.buildings).not.toContain('notreDame');
  });

  it('keeps the ground a building needs', () => {
    const { state, capital, small } = roads();
    // A Lighthouse needs the coast, and nothing here is coast.
    build(state, capital, 'lighthouse');
    expect(small.buildings).not.toContain('lighthouse');
  });

  it('is one step: the town pays no reward for it, and the building goes no further', () => {
    const { state, capital, small } = roads();
    const events = () => seat(state).statecraft.payouts?.length ?? 0;
    slot(state, 'theRegistan');
    const queue = [building('market')];
    small.queue = [...queue];
    const before = events();
    build(state, capital, 'library');
    expect(events()).toBe(before);
    expect(small.queue).toEqual(queue);
    expect(small.buildings.filter((id) => id === 'library')).toHaveLength(1);
    build(state, capital, 'market');
    // The town's own copy leaves its queue, and is not raised twice.
    small.hammerBasket = 100_000;
    settleProductionWindfall(state, small);
    expect(small.buildings.filter((id) => id === 'market')).toHaveLength(1);
    expect(small.queue).toEqual([]);
  });
});

describe('The Devshirme', () => {
  function siege(population: number, decks: string[] = ['devotion', 'commerce']) {
    const state = bareState(24, 12);
    town(state, 3, 5, 6);
    town(state, 20, 9, 6, 1);
    const prize = town(state, 10, 5, population, 1);
    hold(state, 'theDevshirme');
    seat(state, 0).decks = ['dominion', 'scientific'] as never;
    seat(state, 1).decks = decks as never;
    seat(state, 0).statecraft.tier = 4;
    prize.hp = 1;
    const unit = createUnit(state, 0, 'swordsman', 9, 5);
    bumpRevision(state);
    return { state, prize, unit };
  }
  const storm = ({ state, prize, unit }: ReturnType<typeof siege>): OrderId[] => {
    const held = [...seat(state).statecraft.orders];
    for (let blow = 0; blow < 4 && prize.ownerId !== 0; blow++) {
      unit.hasAttacked = false;
      unit.movesLeft = 2;
      unit.hp = 100;
      prize.hp = Math.min(prize.hp, 1);
      bumpRevision(state);
      const result = applyCombat(state, unit.id, { col: prize.col, row: prize.row });
      expect(result.ok ? '' : result.error).toBe('');
    }
    expect(prize.ownerId).toBe(0);
    return seat(state).statecraft.orders.slice(held.length);
  };

  it('gives one card of the former owner’s decks for a town of 12 citizens', () => {
    const board = siege(12);
    const gained = storm(board);
    expect(gained).toHaveLength(1);
    expect(orderDef(gained[0]!).decks.some((deck) => ['devotion', 'commerce'].includes(deck))).toBe(true);
  });

  it('gives nothing for a smaller town, and rolls nothing for it', () => {
    const [small, plain] = [siege(11), siege(11)];
    seat(plain.state).statecraft.doctrines = [];
    bumpRevision(plain.state);
    expect(storm(small)).toEqual([]);
    expect(storm(plain)).toEqual([]);
    expect(small.state.rng).toEqual(plain.state.rng);
  });

  it('draws the same card from the same state', () => {
    const [one, two] = [siege(14), siege(14)];
    expect(storm(one)).toEqual(storm(two));
    expect(one.state.rng).toEqual(two.state.rng);
  });

  it('gives nothing from an owner with no decks', () => {
    expect(storm(siege(12, []))).toEqual([]);
  });
});

describe('The Landsturm', () => {
  it('raises a free melee unit in each of the four largest towns every eight turns', () => {
    const state = quiet(40);
    const towns = [9, 8, 7, 6, 5].map((size, i) => town(state, 3 + 7 * i, 5, size));
    hold(state, 'theLandsturm');
    state.units = [];
    state.turn = 15;
    runPeriodicBoons(state);
    expect(state.units).toHaveLength(0);
    state.turn = 16;
    runPeriodicBoons(state);
    expect(state.units).toHaveLength(4);
    expect(state.units.every((unit) => unit.ownerId === 0 && unit.freeUpkeep === true)).toBe(true);
    const near = (city: City) => state.units.filter((unit) => Math.abs(unit.col - city.col) <= 1 && Math.abs(unit.row - city.row) <= 1).length;
    expect(towns.map(near)).toEqual([1, 1, 1, 1, 0]);
  });
});

describe('Commission: The Guarantor Powers', () => {
  function guarantor(quests: number[], patrons: (number | undefined)[]): GameState {
    const state = quiet();
    town(state, 5, 5, 6);
    town(state, 20, 5, 6, 1);
    const rows = ['khiva', 'siena', 'kyoto'];
    const sites = quests.map((_, i) => town(state, 5 + 7 * i, 10, 3, 1));
    state.independents = quests.map((n, i) => ({
      seat: 10 + i, cityId: sites[i]!.id, row: rows[i], age: 1, patron: patrons[i], courts: [{ by: 0, quests: n }],
    })) as never;
    bumpRevision(state);
    return state;
  }

  it('counts the envoys in every independent town at one time', () => {
    const state = guarantor([3, 2, 1], [0, 0, undefined]);
    const sum = state.independents!.reduce((total, court) => total + envoysIn(state, court, 0), 0);
    expect(commissionFigure(state, 0, 'envoys')).toBe(sum);
    expect(sum).toBe(6);
    expect(commissionFigure(state, 1, 'envoys')).toBe(0);
    expect(orderDef('theGuarantorPowers' as OrderId).commission!.goals).toEqual([{ kind: 'reached', figure: 'envoys', count: 6 }]);
  });

  function fulfilled(state: GameState): void {
    const lasting = orderDef('theGuarantorPowers' as OrderId).commission!.reward[0] as { lasting: never };
    const sc = seat(state).statecraft;
    sc.commissionsFulfilled = [{ card: 'theGuarantorPowers', turn: state.turn, lasting: lasting.lasting }] as never;
    bumpRevision(state);
  }

  it('sends two free melee units for each patronage when another empire declares war', () => {
    const state = guarantor([3, 3, 1], [0, 0, 1]);
    fulfilled(state);
    const units = windfallPayout(state, 0, 'declareWar', 0, 0, { warDefender: true }).units;
    expect(units).toHaveLength(4);
    state.units = [];
    declareWarAt(state, 1, 0);
    const mine = state.units.filter((unit) => unit.ownerId === 0);
    expect(mine).toHaveLength(4);
    expect(mine.every((unit) => unit.freeUpkeep === true)).toBe(true);
  });

  it('sends nothing when you declare the war, or with no patronage', () => {
    const state = guarantor([3, 3, 1], [0, 0, 1]);
    fulfilled(state);
    state.units = [];
    declareWarAt(state, 0, 1);
    expect(state.units.filter((unit) => unit.ownerId === 0)).toHaveLength(0);
    const lonely = guarantor([3, 3, 1], [1, 1, 1]);
    fulfilled(lonely);
    expect(windfallPayout(lonely, 0, 'declareWar', 0, 0, { warDefender: true }).units).toHaveLength(0);
  });
});

describe('the words and the bots', () => {
  const CARDS = [
    'theCourtOfRudolf', 'theRegistan', 'theAcademyOfSecrets', 'theWelserHouse', 'theInwardRoads',
    'theDevshirme', 'theLandsturm', 'theScourgeOfGod', 'theGuarantorPowers',
  ] as (OrderId | DoctrineId)[];

  it('gives each card of the group clean words and a finite price', () => {
    const state = quiet();
    town(state, 5, 5, 6);
    town(state, 20, 5, 12, 1);
    const ctx = valueContext(state, seat(state));
    for (const id of CARDS) {
      const words = describeCard(id).map((clause) => stripRefs(clause.text)).join(' ');
      expect(words.length, id).toBeGreaterThan(0);
      expect(words, id).not.toMatch(/undefined|NaN|\[\[/);
      expect(Number.isFinite(scoreEffects(anyCardDef(id).effects ?? [], ctx)), id).toBe(true);
    }
  });

  it('pays a rider’s grant to nobody who does not hold the card', () => {
    const state = quiet();
    town(state, 5, 5, 6);
    const payout = windfallPayout(state, 0, 'tech');
    payWindfallGrants(state, seat(state), payout);
    expect(seat(state).statecraft.queueFinishes).toBeUndefined();
  });
});

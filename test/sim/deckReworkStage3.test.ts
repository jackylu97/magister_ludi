/**
 * **The deck rework, stage 3: the Doctrines** (section 10 of
 * `docs/plans/deck-rework-2026-12-24.md`, and the Doctrines readings in
 * `docs/plans/deck-rework-build-2026-12-24.md`).
 *
 * One test or more for each of the 24 Doctrines that are new or changed: it pays
 * what its text says, and the edge its reading names. The old rules of the changed
 * Doctrines keep their tests in the deck files, on rows lent the old effects.
 */
import { describe, expect, it } from 'vitest';

import plan from '../../docs/plans/deck-rework-build-rows.json';
import { nextBotCommand, valueContext } from '../../src/ai/bot';
import { doctrineDecision, scoreCard } from '../../src/ai/council';
import { routeOutlook } from '../../src/ai/routes';
import { explainHappiness } from '../../src/sim/meters';
import {
  controlledResources,
  explainGrowthPercent,
  foundCityAt,
  lendableCopies,
  payOccasionRiders,
  projectBurstHere,
  projectCost,
  purchasableTiles,
  realiseItem,
  refreshCityDerived,
  seizeTile,
  tilePurchasePrice,
} from '../../src/sim/cities';
import { handOverCity } from '../../src/sim/combat';
import { applyCommand, type Command } from '../../src/sim/commands';
import { getTileAt, markFaithBought } from '../../src/sim/map';
import { razeCityAt } from '../../src/sim/diplomacy';
import { runMissionOpenings } from '../../src/sim/missionErrands';
import { openPact } from '../../src/sim/pacts';
import { explainPurchaseCost } from '../../src/sim/purchase';
import { readCity } from '../../src/sim/readings';
import { performRiteAt, settleCompletedRites } from '../../src/sim/religion';
import type { RiteId } from '../../src/sim/religionData';
import { luxuryLoans } from '../../src/sim/resourceEffects';
import { RULES } from '../../src/sim/rulesData';
import {
  type City,
  type GameState,
  type Player,
  addBuilding,
  bumpRevision,
  createUnit,
  playerById,
  spendFaith,
} from '../../src/sim/state';
import {
  cardExtraChairs,
  doctrineBagFor,
  drawOrderOffer,
  describeCard,
  explainCardCityYields,
  settleCountedChairs,
} from '../../src/sim/statecraft';
import {
  type DoctrineId,
  type OrderId,
  DECK_IDS,
  DOCTRINE_IDS,
  doctrineDef,
  orderDef,
} from '../../src/sim/statecraftData';
import { ALL_TECH_IDS, type TechId, isCharterTech, techDef } from '../../src/sim/techData';
import { settleResearch } from '../../src/sim/tech';
import { hasSendablePair, routeSlots, usedRouteSlots } from '../../src/sim/trade';
import { openWar } from '../../src/sim/wars';
import { unitDef } from '../../src/sim/unitData';
import { cityContext, explainTileYield } from '../../src/sim/yields/hex';
import { productionModifiers } from '../../src/sim/yields/town';
import { at, bareState } from './improvementHelpers';

type Voice = 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';

function seat(state: GameState, id = 0): Player {
  return playerById(state, id)!;
}

function hold(state: GameState, id: string, playerId = 0): void {
  seat(state, playerId).statecraft.doctrines.push(id as DoctrineId);
  bumpRevision(state);
}

function drop(state: GameState, id: string): void {
  const sc = seat(state).statecraft;
  sc.doctrines = sc.doctrines.filter((held) => held !== id);
  bumpRevision(state);
}

function slot(state: GameState, id: string): void {
  const sc = seat(state).statecraft;
  sc.orders.push(id as OrderId);
  sc.slots.push({ card: id as OrderId, sealedUntil: state.turn });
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

/** A board where no culture or renown opens an offer by itself. */
function quiet(width = 24, height = 12): GameState {
  const state = bareState(width, height);
  for (const player of state.players) {
    player.culturePool = -10_000;
    player.renownPool = -10_000;
  }
  return state;
}

function pays(state: GameState, city: City, card: string, voice: Voice): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

/** Finishes the technology by the ordinary path. */
function learn(state: GameState, tech: TechId): void {
  const player = seat(state);
  player.techsResearched = player.techsResearched.filter((id) => id !== tech);
  player.researching = tech;
  player.sciencePool = 1_000_000;
  bumpRevision(state);
  expect(settleResearch(state, player)?.techId).toBe(tech);
  player.sciencePool = 0;
  bumpRevision(state);
}

function send(state: GameState, command: object): ReturnType<typeof applyCommand> {
  return applyCommand(state, command as Command);
}

/** A refused command leaves the state as it was, byte for byte. */
function refused(state: GameState, command: object): string {
  const before = JSON.stringify(state);
  const result = send(state, command);
  expect(result.ok).toBe(false);
  expect(JSON.stringify(state)).toBe(before);
  return result.ok ? '' : result.error;
}

/** The bot's own commands on this board, one after the other, until it ends its turn. */
function botPlays(state: GameState, stop: (command: Command) => boolean, most = 60): Command | null {
  for (let step = 0; step < most; step++) {
    const command = nextBotCommand(state, 0);
    if (command === null) return null;
    if (stop(command)) return command;
    if (!applyCommand(state, command).ok) return null;
  }
  return null;
}

describe('the 30 rows of the build plan', () => {
  it('matches each row’s text, deck and tier, and retires the cut ones', () => {
    expect(plan.doctrines).toHaveLength(30);
    for (const row of plan.doctrines) {
      const id = DOCTRINE_IDS.find((one) => doctrineDef(one).name === row.name)!;
      const def = doctrineDef(id);
      expect(def.decks, row.name).toEqual([row.deck.toLowerCase()]);
      expect(def.band, row.name).toBe(row.tier === 'I' ? 1 : 2);
      if (row.verdict === 'Cut') expect(def.retired, row.name).toBe(true);
      else {
        expect(def.retired, row.name).toBeUndefined();
        expect(def.text, row.name).toBe(row.proposed);
        expect(def.flavor!.length, row.name).toBeGreaterThan(0);
        expect(describeCard(id).length, row.name).toBeGreaterThan(0);
      }
    }
  });

  it('leaves every pair of decks at least three Doctrines at Tier I and at Tier II', () => {
    for (const one of DECK_IDS) for (const two of DECK_IDS) {
      if (one === two) continue;
      const state = quiet();
      seat(state).decks = [one, two];
      for (const tier of [1, 2]) {
        const bag = doctrineBagFor(state, seat(state), tier);
        expect(bag.length, `${one} and ${two}, tier ${tier}`).toBeGreaterThanOrEqual(3);
        for (const id of bag) expect(doctrineDef(id).retired).toBeUndefined();
      }
    }
  });

  it('gives the bots a finite price for each row, and a pick from each offer', () => {
    const state = quiet();
    town(state, 5, 5, 6);
    town(state, 14, 5, 4, 1);
    const live = plan.doctrines
      .filter((row) => row.verdict !== 'Cut')
      .map((row) => DOCTRINE_IDS.find((one) => doctrineDef(one).name === row.name)!);
    const ctx = valueContext(state, seat(state));
    for (const id of live) {
      const score = scoreCard(seat(state), id, ctx);
      expect(Number.isFinite(score), id).toBe(true);
      seat(state).statecraft.pendingDoctrine = { tier: doctrineDef(id).tier, options: [id] } as never;
      const command = doctrineDecision(state, seat(state), () => ctx).command;
      expect(command!.type, `${id} at ${score}`).toBe(score > 0 ? 'chooseDoctrine' : 'skipDoctrineOffer');
      delete seat(state).statecraft.pendingDoctrine;
    }
  });
});

describe('Commerce', () => {
  /** A post of seat 0 in a rival town that has opened silk and wine. */
  function posted(): { state: GameState; home: City; abroad: City } {
    const state = quiet();
    state.wars = [];
    const home = town(state, 5, 5);
    const abroad = town(state, 14, 5, 4, 1);
    for (const [col, id, work] of [[13, 'silk', 'plantation'], [15, 'wine', 'plantation']] as const) {
      const tile = at(state, col, 5);
      tile.resource = id as never;
      tile.improvement = work as never;
    }
    abroad.posts = [{ by: 0, since: state.turn - 100 }] as never;
    bumpRevision(state);
    return { state, home, abroad };
  }

  it('The Sogdian Colonies holds every luxury the town opened, for happiness, and takes nothing from its owner', () => {
    const { state } = posted();
    const theirs = [...controlledResources(state, 1, 'luxury')].sort();
    expect(theirs).toEqual(['silk', 'wine']);
    const before = explainHappiness(state, 0).reduce((sum, line) => sum + line.value, 0);
    expect(luxuryLoans(state, 0)).toEqual([]);
    hold(state, 'theSogdianColonies');
    expect(luxuryLoans(state, 0).map((loan) => loan.id).sort()).toEqual(['silk', 'wine']);
    expect([...controlledResources(state, 1, 'luxury')].sort()).toEqual(theirs);
    const after = explainHappiness(state, 0).reduce((sum, line) => sum + line.value, 0);
    // The happiness of two luxuries, and what wine's own bonus adds at the same rate as an import.
    const loaned = explainHappiness(state, 0).filter((line) => line.source.includes('on loan'));
    expect(loaned.filter((line) => line.value === RULES.meters.happiness.perUniqueLuxury).map((line) => line.source)).toEqual(['Silk · on loan', 'Wine · on loan']);
    expect(loaned.reduce((sum, line) => sum + line.value, 0)).toBe(after - before);
  });

  it('The Sogdian Colonies’ copies cannot be lent, are not controlled, and stop in a war', () => {
    const { state } = posted();
    hold(state, 'theSogdianColonies');
    expect(controlledResources(state, 0, 'luxury')).toEqual([]);
    expect(lendableCopies(state, 0, 'silk' as never)).toBe(0);
    refused(state, {
      type: 'proposeDeal', playerId: 0, toId: 1, give: { gold: 0, resources: [{ id: 'silk', copies: 1 }] }, take: { gold: 0, resources: [] },
    });
    openWar(state, 0, 1);
    bumpRevision(state);
    expect(luxuryLoans(state, 0)).toEqual([]);
  });

  it('The Grand Canal leaves the first domestic route of each town out of the limit', () => {
    const state = quiet();
    state.wars = [];
    const first = town(state, 5, 5);
    const second = town(state, 9, 5);
    const third = town(state, 5, 9);
    const abroad = town(state, 13, 5, 4, 1);
    seat(state).metSeats.push(1);
    const route = (from: City, to: City): object => ({
      type: 'startRoute', playerId: 0, unitId: createUnit(state, 0, 'trader', from.col, from.row).id, fromCityId: from.id, toCityId: to.id,
    });
    // The one counted slot goes to a route abroad.
    expect(routeSlots(state, 0)).toBe(1);
    expect(send(state, route(third, abroad)).ok).toBe(true);
    expect(hasSendablePair(state, 0)).toBe(false);
    refused(state, route(first, second));
    hold(state, 'theGrandCanal');
    expect(hasSendablePair(state, 0)).toBe(true);
    // The bots see the free route while every counted slot is taken.
    expect(routeOutlook(state, seat(state), valueContext(state, seat(state))).open).not.toBeNull();
    expect(send(state, route(first, second)).ok).toBe(true);
    expect(usedRouteSlots(state, 0)).toBe(1);
    // The second route of that town counts, and so does a route abroad.
    refused(state, route(first, third));
    refused(state, route(second, abroad));
    expect(send(state, route(second, first)).ok).toBe(true);
    expect(usedRouteSlots(state, 0)).toBe(1);
  });
});

describe('Scientific', () => {
  it('The Pythagorean Brotherhood pays a building’s cost in science, the first time for each kind', () => {
    const state = quiet();
    const city = town(state, 5, 5);
    const other = town(state, 14, 5);
    const player = seat(state);
    player.researching = null;
    hold(state, 'thePythagoreanBrotherhood');
    const gain = (where: City, id: string): number => {
      const before = player.sciencePool;
      realiseItem(state, where, { kind: 'building', id } as never);
      bumpRevision(state);
      return player.sciencePool - before;
    };
    expect(gain(city, 'market')).toBeGreaterThan(0);
    expect(gain(other, 'market')).toBe(0);
    // A kind a town already held when the Doctrine came does not pay, nor does a wonder.
    addBuilding(state, city, 'barracks');
    bumpRevision(state);
    expect(gain(other, 'barracks')).toBe(0);
    expect(gain(city, 'stonehenge')).toBe(0);
  });

  it('The Pinakes deals a free hand for a charter technology, and not for another', () => {
    const state = quiet();
    town(state, 5, 5);
    hold(state, 'thePinakes');
    const charter = ALL_TECH_IDS.find((id) => isCharterTech(id) && techDef(id).age <= 2)!;
    const plain = ALL_TECH_IDS.find((id) => !isCharterTech(id) && techDef(id).age === 1)!;
    learn(state, plain);
    expect(seat(state).statecraft.pendingOrder ?? null).toBeNull();
    learn(state, charter);
    expect(seat(state).statecraft.pendingOrder?.options.length).toBeGreaterThan(0);
  });

  it('The Grove of Academus makes a Symposium 100% faster, and no other project', () => {
    const state = quiet();
    const city = town(state, 5, 5);
    const percent = (id: string): number =>
      productionModifiers(state, city, { kind: 'project', id } as never)
        .reduce((sum, line) => sum + line.percent, 0);
    const plain = percent('symposium');
    hold(state, 'theGroveOfAcademus');
    expect(percent('symposium') - plain).toBe(100);
    expect(percent('festival')).toBe(plain);
  });

  it('The Peripatetic School holds a Symposium in every town when a great artist acts', () => {
    const run = (held: boolean): City[] => {
      const state = quiet();
      const cities = [town(state, 5, 5), town(state, 14, 5)];
      if (held) hold(state, 'thePeripateticSchool');
      state.recruited.push('homer' as never);
      const person = createUnit(state, 0, 'greatPerson', 5, 5, 'homer' as never);
      bumpRevision(state);
      const result = send(state, { type: 'greatPersonAct', playerId: 0, unitId: person.id });
      expect(result.ok ? null : result.error).toBeNull();
      return cities;
    };
    const symposiums = (city: City): number => (city.timed ?? []).filter((entry) => entry.card === 'symposium').length;
    expect(run(false).map(symposiums)).toEqual([0, 0]);
    const cities = run(true);
    for (const city of cities) {
      expect(symposiums(city)).toBeGreaterThan(0);
      // The artist's own Festival is still held.
      expect(city.timed!.some((entry) => entry.card === 'festival')).toBe(true);
    }
  });

  it('The Academy of Gondishapur completes the research once for each empire building', () => {
    const state = quiet();
    const city = town(state, 5, 5);
    const player = seat(state);
    hold(state, 'theAcademyOfGondishapur');
    const open = ALL_TECH_IDS.filter((id) => techDef(id).age === 1).slice(0, 2);
    player.techsResearched = player.techsResearched.filter((id) => !open.includes(id));
    const build = (id: string): void => {
      realiseItem(state, city, { kind: 'building', id } as never);
      bumpRevision(state);
    };
    // Nothing in research: nothing happens, and that kind is spent.
    player.researching = null;
    build('forum');
    expect(player.techsResearched).not.toContain(open[0]);
    player.researching = open[0]!;
    build('market');
    expect(player.techsResearched).not.toContain(open[0]);
    build('hallOfDeeds');
    expect(player.techsResearched).toContain(open[0]);
    // The same kind raised again completes nothing.
    player.researching = open[1]!;
    city.buildings = city.buildings.filter((id) => id !== 'hallOfDeeds');
    build('hallOfDeeds');
    expect(player.techsResearched).not.toContain(open[1]);
  });

  it('The Greek Fire gives the units a technology unlocks, free of upkeep, and nothing for one that unlocks none', () => {
    const state = quiet();
    town(state, 5, 5);
    hold(state, 'theGreekFire');
    expect(state.units.filter((unit) => unit.ownerId === 0)).toEqual([]);
    learn(state, 'bronzeWorking' as TechId);
    const given = state.units.filter((unit) => unit.ownerId === 0);
    expect(given.length).toBeGreaterThan(0);
    for (const unit of given) expect(unit.freeUpkeep).toBe(true);
    learn(state, ALL_TECH_IDS.find((id) => techDef(id).age === 1 && techDef(id).unlocks.units === undefined)!);
    expect(state.units.filter((unit) => unit.ownerId === 0)).toHaveLength(given.length);
  });
});

describe('Expansionist', () => {
  const growth = (state: GameState, city: City): number =>
    explainGrowthPercent(state, city).filter((line) => line.source.includes('Synoecism')).reduce((sum, line) => sum + line.percent, 0);

  it('Synoecism doubles the growth of every town at six towns, and stops at seven', () => {
    const state = quiet(60, 24);
    const cities = Array.from({ length: 6 }, (_, index) => town(state, 4 + index * 8, 5));
    hold(state, 'synoecism');
    for (const city of cities) expect(growth(state, city)).toBe(100);
    const seventh = town(state, 4, 16);
    expect(growth(state, cities[0]!)).toBe(0);
    seventh.ownerId = 1;
    bumpRevision(state);
    expect(growth(state, cities[0]!)).toBe(100);
  });
});

describe('Dominion', () => {
  it('The Legion Workshops pays a quarter of each garrison unit’s strength, rounded down for each unit', () => {
    const state = quiet();
    const city = town(state, 5, 5);
    hold(state, 'theLegionWorkshops');
    expect(pays(state, city, 'theLegionWorkshops', 'production')).toBe(0);
    let right = 0;
    for (const type of ['warrior', 'archer'] as const) {
      const unit = createUnit(state, 0, type, 5, 5);
      right += Math.floor(unitDef(unit.type).combatStrength / 4);
      bumpRevision(state);
      expect(pays(state, city, 'theLegionWorkshops', 'production')).toBe(right);
    }
    createUnit(state, 0, 'warrior', 6, 5);
    bumpRevision(state);
    expect(pays(state, city, 'theLegionWorkshops', 'production')).toBe(right);
  });

  it('The Cursus Honorum adds a commission of the tier as a fourth card, while one is left', () => {
    const state = quiet();
    town(state, 5, 5);
    const player = seat(state);
    player.decks = ['dominion', 'scientific'];
    player.statecraft.tier = 1;
    const plain = drawOrderOffer(state, player).options.length;
    hold(state, 'theCursusHonorum');
    const offer = drawOrderOffer(state, player);
    expect(offer.options).toHaveLength(plain + 1);
    const fourth = orderDef(offer.options[offer.options.length - 1]!);
    expect(fourth.commission).toBeDefined();
    expect(fourth.band).toBe(1);
    expect(new Set(offer.options).size).toBe(offer.options.length);
    // With every commission of the tier held, the hand has its usual size.
    for (let step = 0; step < 40; step++) {
      const last = drawOrderOffer(state, player).options;
      const commissions = last.filter((id) => orderDef(id).commission !== undefined);
      if (commissions.length === 0) break;
      player.statecraft.orders.push(...commissions);
      bumpRevision(state);
    }
    expect(drawOrderOffer(state, player).options).toHaveLength(plain);
  });

  it('The Magistri Militum offers great generals when a commission is met', () => {
    const state = quiet();
    town(state, 5, 5);
    const player = seat(state);
    payOccasionRiders(state, player, 'commissionMet');
    expect(player.greatPersonOffer).toBeUndefined();
    hold(state, 'theMagistriMilitum');
    payOccasionRiders(state, player, 'commissionMet');
    expect(player.greatPersonOffer!.options.length).toBeGreaterThan(0);
    // A second one waits for the answer to the first, and is not lost.
    payOccasionRiders(state, player, 'commissionMet');
    const before = state.units.length;
    expect(send(state, { type: 'chooseGreatPerson', playerId: 0, optionIndex: 0 }).ok).toBe(true);
    expect(state.units.length).toBe(before + 1);
    expect(player.greatPersonOffer?.options.length).toBeGreaterThan(0);
  });

  it('The Akritai counts a unit beside a town as its garrison, for one town only', () => {
    const state = quiet();
    const city = town(state, 5, 5);
    const other = town(state, 9, 5);
    hold(state, 'theLegionWorkshops');
    const unit = createUnit(state, 0, 'warrior', 6, 5);
    bumpRevision(state);
    expect(pays(state, city, 'theLegionWorkshops', 'production')).toBe(0);
    hold(state, 'theAkritai');
    const right = Math.floor(unitDef('warrior').combatStrength / 4);
    expect(pays(state, city, 'theLegionWorkshops', 'production')).toBe(right);
    expect(pays(state, other, 'theLegionWorkshops', 'production')).toBe(0);
    // A walk away through the command reaches the town's own remembered list.
    expect(readCity(state, city)).toBeDefined();
    unit.movesLeft = 1_000;
    expect(send(state, { type: 'moveUnit', playerId: 0, unitId: unit.id, target: { col: 7, row: 5 } }).ok).toBe(true);
    expect(pays(state, city, 'theLegionWorkshops', 'production')).toBe(0);
  });
});

describe('Devotion', () => {
  /** A town with land to buy, and faith and gold in the bank. */
  function buyer(): { state: GameState; city: City; player: Player } {
    const state = quiet();
    const city = town(state, 5, 5);
    const player = seat(state);
    player.faithPool = 1_000;
    player.gold = 1_000;
    bumpRevision(state);
    return { state, city, player };
  }

  it('The Temenos buys a hex with faith at its gold price, and the hex gains +1 faith', () => {
    const { state, city, player } = buyer();
    const offer = purchasableTiles(state, city)[0]!;
    const command = { type: 'purchaseTile', playerId: 0, cityId: city.id, col: offer.col, row: offer.row, currency: 'faith' };
    refused(state, command);
    hold(state, 'theTemenos');
    refused(state, { ...command, currency: 'silver' });
    const price = tilePurchasePrice(state, 0, city.id, offer);
    expect(send(state, command).ok).toBe(true);
    expect([player.faithPool, player.gold]).toEqual([1_000 - price, 1_000]);
    const tile = at(state, offer.col, offer.row);
    expect(tile.boughtWithFaith).toBe(true);
    const faith = (): number =>
      explainTileYield(tile, cityContext(state, city)).filter((line) => line.source.includes('Temenos')).reduce((sum, line) => sum + line.faith, 0);
    expect(faith()).toBe(1);
    // A hex bought with gold gains nothing, and the mark pays only while the Doctrine is held.
    const next = purchasableTiles(state, city)[0]!;
    expect(send(state, { type: 'purchaseTile', playerId: 0, cityId: city.id, col: next.col, row: next.row }).ok).toBe(true);
    expect(at(state, next.col, next.row).boughtWithFaith).toBeUndefined();
    drop(state, 'theTemenos');
    expect(faith()).toBe(0);
  });

  it('The Temenos refuses a price the faith cannot pay, byte-identical', () => {
    const { state, city, player } = buyer();
    hold(state, 'theTemenos');
    player.faithPool = 0;
    bumpRevision(state);
    const offer = purchasableTiles(state, city, 'faith')[0]!;
    expect(refused(state, { type: 'purchaseTile', playerId: 0, cityId: city.id, col: offer.col, row: offer.row, currency: 'faith' })).toContain('faith');
  });

  it('The Temenos’ mark leaves the hex when another empire takes the town', () => {
    const { state, city } = buyer();
    town(state, 16, 5, 4, 1);
    hold(state, 'theTemenos');
    const offer = purchasableTiles(state, city, 'faith')[0]!;
    expect(send(state, { type: 'purchaseTile', playerId: 0, cityId: city.id, col: offer.col, row: offer.row, currency: 'faith' }).ok).toBe(true);
    expect(getTileAt(state.map, offer.col, offer.row)!.boughtWithFaith).toBe(true);
    handOverCity(state, city, 1);
    expect(getTileAt(state.map, offer.col, offer.row)!.boughtWithFaith).toBeUndefined();
    // A town razed, and a hex seized from its town, lose the mark by the same remover.
    const other = town(state, 5, 9);
    const tile = at(state, 6, 9);
    markFaithBought(tile);
    seizeTile(state, state.cities.find((one) => one.ownerId === 1)!, tile);
    expect(tile.boughtWithFaith).toBeUndefined();
    const last = at(state, 5, 10);
    markFaithBought(last);
    razeCityAt(state, other);
    expect(last.boughtWithFaith).toBeUndefined();
  });

  it('The Temenos: a bot buys a hex with faith', () => {
    const { state } = buyer();
    hold(state, 'theTemenos');
    expect(botPlays(state, (command) => command.type === 'purchaseTile' && command.currency === 'faith')).not.toBeNull();
  });

  it('The Rites of Zhou pays 10 renown for each town’s completed rite, and 3 rerolls for the capital’s', () => {
    const state = quiet();
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    const player = seat(state);
    player.faithPool = 100_000;
    const FASTING = 'riteOfFasting' as RiteId;
    player.charteredRites.push(FASTING);
    hold(state, 'theRitesOfZhou');
    const settle = (): [number, number] => {
      const renown = player.renownPool;
      const rerolls = player.statecraft.freeRerolls ?? 0;
      settleCompletedRites(state);
      return [player.renownPool - renown, (player.statecraft.freeRerolls ?? 0) - rerolls];
    };
    performRiteAt(state, player, second, FASTING);
    const start = state.turn;
    expect(settle()).toEqual([0, 0]);
    state.turn = start + 9;
    bumpRevision(state);
    expect(settle()).toEqual([10, 0]);
    // A rite over the empire counts for each town that keeps it.
    state.turn = start + 20;
    second.timed = [];
    for (const city of [capital, second]) performRiteAt(state, player, city, FASTING);
    state.turn += 9;
    bumpRevision(state);
    expect(settle()).toEqual([20, 3]);
    // A rite that is gone before its ten turns end completes nothing.
    capital.timed = [];
    second.timed = [];
    bumpRevision(state);
    expect(settle()).toEqual([0, 0]);
  });

  it('The Eanna sells production and gold buildings for faith in a town with a Shrine', () => {
    const { state, city, player } = buyer();
    const plain = town(state, 14, 5);
    addBuilding(state, city, 'shrine');
    const buy = (where: City, id: string): object => ({
      type: 'purchaseItem', playerId: 0, cityId: where.id, item: { kind: 'building', id }, currency: 'faith',
    });
    bumpRevision(state);
    refused(state, buy(city, 'market'));
    hold(state, 'theEanna');
    refused(state, buy(plain, 'market'));
    refused(state, buy(city, 'library'));
    const price = explainPurchaseCost(state, 0, city.id, { kind: 'building', id: 'market' } as never, 'faith')!.total;
    expect(send(state, buy(city, 'market')).ok).toBe(true);
    expect(player.faithPool).toBe(1_000 - price);
    expect(botPlays(state, (command) =>
      command.type === 'purchaseItem' && command.currency === 'faith' && command.item.kind === 'building')).not.toBeNull();
  });

  it('The Inexhaustible Treasury grants gold equal to half of the faith spent', () => {
    const { state, player } = buyer();
    spendFaith(state, player, 41);
    expect(player.gold).toBe(1_000);
    hold(state, 'theInexhaustibleTreasury');
    spendFaith(state, player, 41);
    expect(player.gold).toBe(1_020.5);
  });

  it('The Nestorian Missions pays 15 science and 15 culture for each citizen of a foreign town, and nothing at home', () => {
    const state = quiet();
    const home = town(state, 5, 5, 3);
    const abroad = town(state, 14, 5, 5, 1);
    const player = seat(state);
    player.researching = null;
    hold(state, 'theNestorianMissions');
    const opens = (city: City): [number, number] => {
      const before = [player.sciencePool, player.culturePool];
      city.missions = [{ by: 0, opensTurn: state.turn }] as never;
      bumpRevision(state);
      runMissionOpenings(state);
      delete city.missions;
      return [player.sciencePool - before[0]!, player.culturePool - before[1]!];
    };
    expect(opens(home)).toEqual([0, 0]);
    expect(opens(abroad)).toEqual([75, 75]);
  });
});

describe('Magisterial', () => {
  it('The Choregia buys a Festival with gold, and it pays as one the town built', () => {
    const state = quiet();
    const city = town(state, 5, 5);
    const player = seat(state);
    player.gold = 10_000;
    bumpRevision(state);
    const buy = (id: string, currency = 'gold'): object => ({
      type: 'purchaseItem', playerId: 0, cityId: city.id, item: { kind: 'project', id }, currency,
    });
    refused(state, buy('festival'));
    hold(state, 'theChoregia');
    // The town must be able to hold a Festival, so its technology comes first.
    refused(state, buy('festival'));
    player.techsResearched.push('kingship' as TechId);
    bumpRevision(state);
    refused(state, buy('symposium'));
    refused(state, buy('festival', 'faith'));
    const price = explainPurchaseCost(state, 0, city.id, { kind: 'project', id: 'festival' } as never, 'gold')!.total;
    const burst = projectBurstHere(state, 0, 'festival', projectCost(state, 0, 'festival'))!.amount;
    const culture = player.culturePool;
    const result = send(state, buy('festival'));
    expect(result.ok ? null : result.error).toBeNull();
    expect(player.gold).toBe(10_000 - price);
    expect(player.culturePool - culture).toBe(burst);
    expect(city.timed!.some((entry) => entry.card === 'festival')).toBe(true);
    player.gold = 0;
    bumpRevision(state);
    refused(state, buy('festival'));
  });

  it('The Choregia: a bot buys a Festival with gold for a large town that needs happiness', () => {
    const state = quiet();
    town(state, 5, 5, 12);
    const player = seat(state);
    player.techsResearched = player.techsResearched.filter((id) => techDef(id).age <= 2);
    player.techsResearched.push('kingship' as TechId);
    player.gold = 5_000;
    hold(state, 'theChoregia');
    // Good ground beyond the town's own. Happiness is worth what the next town
    // would be worth, and a town on this board's bare grass is worth little.
    for (const tile of state.map.tiles) {
      if (Math.abs(tile.col - 5) > 3 || Math.abs(tile.row - 5) > 3) tile.resource = 'wheat';
    }
    bumpRevision(state);
    expect(botPlays(state, (command) => command.type === 'purchaseItem' && command.item.kind === 'project')).not.toBeNull();
  });

  it('The Periclean Works pays the capital for the wonders in the capital alone', () => {
    const state = quiet();
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    hold(state, 'thePericleanWorks');
    addBuilding(state, capital, 'stonehenge');
    addBuilding(state, second, 'pyramids');
    bumpRevision(state);
    for (const voice of ['production', 'culture'] as const) {
      expect(pays(state, capital, 'thePericleanWorks', voice)).toBe(3);
      expect(pays(state, second, 'thePericleanWorks', voice)).toBe(0);
    }
  });

  it('The Amphictyony pays the capital for every quest completed this game, earlier ones too', () => {
    const state = quiet();
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    seat(state).questsCompleted = 2;
    hold(state, 'theAmphictyony');
    for (const voice of ['production', 'culture'] as const) {
      expect(pays(state, capital, 'theAmphictyony', voice)).toBe(6);
      expect(pays(state, second, 'theAmphictyony', voice)).toBe(0);
    }
  });

  it('The Peregrini counts a great-person work as a wonder for the cards, and not as a building', () => {
    const state = quiet();
    const capital = town(state, 5, 5);
    hold(state, 'thePericleanWorks');
    addBuilding(state, capital, 'stonehenge');
    at(state, 6, 5).improvement = 'academy' as never;
    bumpRevision(state);
    expect(pays(state, capital, 'thePericleanWorks', 'culture')).toBe(3);
    hold(state, 'thePeregrini');
    expect(pays(state, capital, 'thePericleanWorks', 'culture')).toBe(6);
    // A work outside the empire's borders is not one of your works.
    at(state, 20, 10).improvement = 'academy' as never;
    bumpRevision(state);
    expect(pays(state, capital, 'thePericleanWorks', 'culture')).toBe(6);
  });

  it('The New Rome counts the capital’s culture buildings twice for a card that counts them', () => {
    const state = quiet();
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    for (const city of [capital, second]) addBuilding(state, city, 'monument');
    const counted = COUNTS_CULTURE;
    slot(state, counted.card);
    const plain = [capital, second].map((city) => pays(state, city, counted.card, counted.voice));
    expect(plain[0]).toBeGreaterThan(0);
    hold(state, 'theNewRome');
    expect(pays(state, capital, counted.card, counted.voice)).toBe(plain[0]! * 2);
    expect(pays(state, second, counted.card, counted.voice)).toBe(plain[1]);
  });

  it('The Heqin opens one Wildcard chair for each alliance, and closes it when the alliance ends', () => {
    const state = quiet();
    town(state, 5, 5);
    const sc = seat(state).statecraft;
    const chairs = sc.slots.length;
    hold(state, 'theHeqin');
    openPact(state, 0, 1);
    settleCountedChairs(state);
    // A friendship is not an alliance.
    expect(cardExtraChairs(state, 0, 'wildcard')).toBe(0);
    state.pacts[0]!.alliance = 'military' as never;
    bumpRevision(state);
    settleCountedChairs(state);
    expect(cardExtraChairs(state, 0, 'wildcard')).toBe(1);
    expect(sc.slots).toHaveLength(chairs + 1);
    state.pacts = [];
    bumpRevision(state);
    settleCountedChairs(state);
    expect(sc.slots).toHaveLength(chairs);
  });
});

/** An Order that pays each town for its culture buildings. */
const COUNTS_CULTURE: { card: string; voice: Voice } = { card: 'civicGranaries', voice: 'production' };

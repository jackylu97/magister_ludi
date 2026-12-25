/**
 * **The deck rework, stage 1** (`docs/plans/deck-rework-build-2026-12-24.md`).
 *
 * Stage 1 built the cards of tiers 0 to 2 that fit the shapes the code has,
 * with small additions to a few of them. This file checks what those additions
 * pay: the new counts, the new goal figures, the new conditions, and the three
 * charter technologies of the small set. It also checks that a bot can price
 * every dealt card of tiers 0 to 2.
 */
import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { scoreCard } from '../../src/ai/council';
import { onDraftWorth } from '../../src/ai/value';
import { bestMeleeFor, bestOfClassFor, claimTile, foundCityAt, realiseItem, refreshCityDerived } from '../../src/sim/cities';
import { applyCommand } from '../../src/sim/commands';
import { commissionProgress } from '../../src/sim/commissions';
import { raiseImprovement } from '../../src/sim/map';
import { purchaseItemAt } from '../../src/sim/purchase';
import { performRiteAt, pressLump, riteCostFor, settleKeptRites } from '../../src/sim/religion';
import type { RiteId } from '../../src/sim/religionData';
import { explainCityRenown } from '../../src/sim/renown';
import { type City, type GameState, addBuilding, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import {
  cardCityStat,
  cardCombatLines,
  cardHappiness,
  cardUnitStat,
  describeCard,
  explainCardCityYields,
  explainCardEmpireYields,
  stripRefs,
} from '../../src/sim/statecraft';
import { ORDER_IDS, type OrderId, SMALL_SET_ORDER_IDS, orderDef, orderIsDealt } from '../../src/sim/statecraftData';
import { isUnlocked } from '../../src/sim/tech';
import type { TechId } from '../../src/sim/techData';
import { explainTileYield, yieldContextFor } from '../../src/sim/yields/hex';
import { foldCity, productionModifiers } from '../../src/sim/yields/town';
import { at, bareState } from './improvementHelpers';

type Voice = 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';

function slot(state: GameState, id: string): void {
  const sc = playerById(state, 0)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  if (!orderDef(card).commission) sc.slots.push({ card, sealedUntil: state.turn });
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

function raise(state: GameState, city: City, id: Parameters<typeof addBuilding>[2]): void {
  addBuilding(state, city, id);
  refreshCityDerived(state, city);
  bumpRevision(state);
}

function townPays(state: GameState, city: City, card: string, voice: Voice): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

function empirePays(state: GameState, card: string, voice: Voice): number {
  return explainCardEmpireYields(state, 0)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

function said(id: string): string[] {
  return describeCard(id as OrderId).map((clause) => stripRefs(clause.text));
}

const DEALT = [...ORDER_IDS, ...SMALL_SET_ORDER_IDS].filter(
  (id) => orderDef(id).small === true && orderIsDealt(id) && orderDef(id).band <= 2,
);

describe('every dealt card of tiers 0 to 2', () => {
  it('has words, and a finite price for a bot', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5, 6);
    town(state, 14, 5, 3);
    raise(state, city, 'library');
    const player = playerById(state, 0)!;
    const ctx = valueContext(state, player);
    expect(DEALT.length).toBeGreaterThan(200);
    for (const id of DEALT) {
      const words = said(id).join(' ');
      expect(words.length, id).toBeGreaterThan(0);
      expect(words, id).not.toMatch(/undefined|NaN|\[\[/);
      expect(Number.isFinite(scoreCard(player, id, ctx)), id).toBe(true);
      expect(Number.isFinite(onDraftWorth(id, ctx)), id).toBe(true);
    }
  });
});

describe('purchases and growth', () => {
  it('The Bargain Tables pays 10 culture for a bought unit and for a bought building', () => {
    for (const item of [{ kind: 'building', id: 'granary' }, { kind: 'unit', id: 'worker' }] as const) {
      const state = bareState();
      const city = town(state, 5, 5);
      const player = playerById(state, 0)!;
      player.gold = 10_000;
      slot(state, 'theBargainTables');
      const before = player.culturePool;
      purchaseItemAt(state, player, city, item, 'gold');
      expect(player.culturePool - before, item.id).toBe(10);
    }
    expect(said('theBargainTables')).toEqual(['buying a building or buying a unit grants +10 culture']);
  });

  it('The Datini Ledgers starts at nothing and gains two in each voice for a purchase', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    const player = playerById(state, 0)!;
    player.gold = 10_000;
    slot(state, 'theDatiniLedgers');
    expect(townPays(state, city, 'theDatiniLedgers', 'science')).toBe(0);
    purchaseItemAt(state, player, city, { kind: 'building', id: 'granary' }, 'gold');
    bumpRevision(state);
    expect(townPays(state, city, 'theDatiniLedgers', 'science')).toBe(2);
    expect(townPays(state, city, 'theDatiniLedgers', 'culture')).toBe(2);
  });

  it('The Grain Merchants pays 1 gold for every five food the town makes, before its citizens eat', () => {
    const state = bareState();
    const city = town(state, 5, 5, 8);
    const food = foldCity(state, city).food;
    expect(food).toBeGreaterThanOrEqual(10);
    slot(state, 'smallTheGrainMerchants');
    expect(townPays(state, city, 'smallTheGrainMerchants', 'gold')).toBe(Math.floor(food / 5));
  });
});

describe('defensive buildings and garrisons', () => {
  it('The Wall Wardens multiplies a town’s defensive buildings by the fighting units in it', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    slot(state, 'theWallWardens');
    raise(state, city, 'palisade');
    expect(townPays(state, city, 'theWallWardens', 'science')).toBe(0);
    createUnit(state, 0, 'warrior', city.col, city.row);
    createUnit(state, 0, 'worker', city.col, city.row);
    bumpRevision(state);
    expect(townPays(state, city, 'theWallWardens', 'science')).toBe(1);
    raise(state, city, 'barracks');
    raise(state, city, 'stoneWalls');
    // The Barracks adds no defence, so two buildings count.
    expect(townPays(state, city, 'theWallWardens', 'science')).toBe(2);
    const happy = cardHappiness(state, 0).filter((line) => line.card === 'theWallWardens');
    expect(happy.reduce((sum, line) => sum + line.amount, 0)).toBe(2);
  });

  it('The City Engineers doubles production towards defensive buildings only', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    slot(state, 'theCityEngineers');
    const percent = (id: 'palisade' | 'granary') =>
      productionModifiers(state, city, { kind: 'building', id })
        .filter((line) => line.source.includes('City Engineers'))
        .reduce((sum, line) => sum + line.percent, 0);
    expect(percent('palisade')).toBe(100);
    expect(percent('granary')).toBe(0);
  });

  it('The Palisades adds ten strength to a town of nine or fewer citizens', () => {
    const state = bareState(24, 12);
    const small = town(state, 4, 5, 9);
    const large = town(state, 14, 5, 10);
    const before = [small, large].map((city) => cardCityStat(state, city, 'defense').reduce((sum, line) => sum + line.amount, 0));
    slot(state, 'thePalisades');
    const after = [small, large].map((city) => cardCityStat(state, city, 'defense').reduce((sum, line) => sum + line.amount, 0));
    expect(after[0]! - before[0]!).toBe(10);
    expect(after[1]! - before[1]!).toBe(0);
  });

  it('the Bastion strengthens your units inside its own town’s borders, and nobody else', () => {
    const state = bareState(24, 12);
    const walled = town(state, 4, 5);
    const bare = town(state, 14, 5);
    raise(state, walled, 'bastion');
    const mine = createUnit(state, 0, 'warrior', 4, 4);
    const other = createUnit(state, 0, 'warrior', 14, 4);
    const rival = createUnit(state, 1, 'warrior', 5, 5);
    for (const [col, row, city] of [[4, 4, walled], [5, 5, walled], [14, 4, bare]] as const) {
      claimTile(state, city, at(state, col, row));
    }
    bumpRevision(state);
    const strength = (unit: typeof mine) =>
      cardCombatLines(state, {
        unit,
        side: 'defend',
        tile: at(state, unit.col, unit.row),
        vsBarbarians: false,
        vsCity: false,
        targetHp: 100,
        targetMaxHp: 100,
      })
        .filter((line) => line.source.includes('Bastion'))
        .reduce((sum, line) => sum + line.amount, 0);
    expect(strength(mine)).toBe(3);
    expect(strength(other)).toBe(0);
    expect(strength(rival)).toBe(0);
  });
});

describe('the goals', () => {
  it('The Twin Shrines counts Shrines and no other building', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    slot(state, 'commissionTheTwinShrines');
    const have = () => commissionProgress(state, 0, 'commissionTheTwinShrines' as OrderId)[0]!.have;
    realiseItem(state, city, { kind: 'building', id: 'monument' }, { fromProduction: true });
    expect(have()).toBe(0);
    realiseItem(state, city, { kind: 'building', id: 'shrine' }, { fromProduction: true });
    expect(have()).toBe(1);
  });

  it('The Long Patrol counts the hexes the empire has revealed', () => {
    const state = bareState();
    town(state, 5, 5);
    slot(state, 'commissionTheLongPatrol');
    state.visibility[0]!.fill(0);
    for (let index = 0; index < 7; index += 1) state.visibility[0]![index] = 1;
    bumpRevision(state);
    expect(commissionProgress(state, 0, 'commissionTheLongPatrol' as OrderId)[0]!.have).toBe(7);
  });

  it('The Border Watch counts the fighting units that stand in your towns now', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    slot(state, 'commissionTheBorderWatch');
    createUnit(state, 0, 'warrior', city.col, city.row);
    createUnit(state, 0, 'worker', city.col, city.row);
    createUnit(state, 0, 'warrior', 1, 1);
    bumpRevision(state);
    expect(commissionProgress(state, 0, 'commissionTheBorderWatch' as OrderId)[0]!.have).toBe(1);
  });
});

describe('units', () => {
  it('The Sword of State gives one melee unit and one ranged unit', () => {
    const state = bareState();
    town(state, 5, 5);
    const player = playerById(state, 0)!;
    player.techsResearched.push('archery' as TechId);
    bumpRevision(state);
    const melee = bestMeleeFor(state, 0)!;
    const ranged = bestOfClassFor(state, 0, 'ranged')!;
    expect(ranged).not.toBeNull();
    player.statecraft.pendingOrder = { options: ['smallTheSwordOfState' as OrderId] };
    expect(applyCommand(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 }).ok).toBe(true);
    expect(state.units.filter((unit) => unit.ownerId === 0).map((unit) => unit.type).sort()).toEqual([melee, ranged].sort());
    for (const unit of state.units) expect(unit.freeUpkeep, unit.type).toBe(true);
  });

  it('The Work Gangs gives two more charges to a worker gained while it is seated', () => {
    const state = bareState();
    const held = createUnit(state, 0, 'worker', 2, 2);
    const charges = held.chargesLeft!;
    slot(state, 'theWorkGangs');
    expect(held.chargesLeft).toBe(charges);
    expect(createUnit(state, 0, 'worker', 3, 2).chargesLeft).toBe(charges + 2);
  });

  it('The Field Surgeons heals on every hex that is not yours', () => {
    const state = bareState(24, 12);
    const mine = town(state, 4, 5);
    const theirs = town(state, 16, 5, 4, 1);
    slot(state, 'theFieldSurgeons');
    const heal = (col: number, row: number) => cardUnitStat(state, createUnit(state, 0, 'warrior', col, row), 'heal');
    expect(heal(mine.col, mine.row)).toBe(0);
    expect(heal(10, 1)).toBe(10);
    expect(heal(theirs.col, theirs.row - 1)).toBe(10);
  });
});

describe('faith', () => {
  const RITE = 'riteOfFasting' as RiteId;

  function faithful(): { state: GameState; city: City } {
    const state = bareState(24, 12);
    const city = town(state, 5, 5);
    const player = playerById(state, 0)!;
    player.faithPool = 100_000;
    player.charteredRites.push(RITE);
    bumpRevision(state);
    return { state, city };
  }

  it('The Octave halves the price of a rite, and joins another price rule by buying power', () => {
    const { state } = faithful();
    const plain = riteCostFor(state, 0);
    slot(state, 'smallDevotionTheQuietHours');
    expect(riteCostFor(state, 0)).toBe(Math.floor(plain / 2));
    // The Capitulary of Herstal halves it too. The two buy three rites for one, not a free rite.
    playerById(state, 0)!.statecraft.doctrines.push('theCapitularyOfHerstal' as never);
    bumpRevision(state);
    expect(riteCostFor(state, 0)).toBe(Math.floor(plain / 3));
  });

  it('The Rogations counts a rite that starts, and not the turns it is kept', () => {
    const { state, city } = faithful();
    slot(state, 'smallTheRogations');
    expect(empirePays(state, 'smallTheRogations', 'faith')).toBe(0);
    performRiteAt(state, playerById(state, 0)!, city, RITE);
    bumpRevision(state);
    expect(empirePays(state, 'smallTheRogations', 'faith')).toBe(1);
    expect(empirePays(state, 'smallTheRogations', 'culture')).toBe(1);
    for (let turn = 0; turn < 12; turn += 1) {
      state.turn += 1;
      settleKeptRites(state);
    }
    bumpRevision(state);
    expect(empirePays(state, 'smallTheRogations', 'faith')).toBe(1);
  });

  it('The Edict of Thessalonica stops the pressure of another religion on your towns', () => {
    const pressed = (withCard: boolean, religionOwner: number): number => {
      const state = bareState(24, 12);
      const mine = town(state, 5, 5, 6);
      const site = religionOwner === 0 ? mine : town(state, 16, 5, 6, 1);
      at(state, site.col, site.row).improvement = 'holySite';
      state.religions.push({
        id: 0,
        founderId: religionOwner,
        name: 'The Testament',
        pantheon: [],
        follower: [],
        enhancer: [],
        foundedTurn: state.turn,
        holySite: { col: site.col, row: site.row },
      } as never);
      if (withCard) slot(state, 'theEdictOfThessalonica');
      bumpRevision(state);
      pressLump(state, state.religions[0]!, mine, 1, 10_000);
      return mine.followers?.[0] ?? 0;
    };
    expect(pressed(false, 1)).toBeGreaterThan(0);
    expect(pressed(true, 1)).toBe(0);
    expect(pressed(true, 0)).toBeGreaterThan(0);
  });
});

describe('the charter technologies of the small set', () => {
  it('each building opens with its technology', () => {
    for (const [tech, building] of [['physicalTraining', 'palaestra'], ['fortificationWorks', 'bastion']] as const) {
      const state = bareState();
      town(state, 5, 5);
      expect(isUnlocked(state, 0, 'building', building), building).toBe(false);
      playerById(state, 0)!.techsResearched.push(tech);
      bumpRevision(state);
      expect(isUnlocked(state, 0, 'building', building), building).toBe(true);
    }
  });

  it('the Palaestra gives science and scholar renown', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    const science = foldCity(state, city).science;
    raise(state, city, 'palaestra');
    expect(foldCity(state, city).science - science).toBe(2);
    const lines = explainCityRenown(city).filter((line) => line.source.includes('Palaestra'));
    expect(lines.map((line) => [line.family, line.amount])).toEqual([['scholar', 2]]);
  });

  it('Improved Tools adds 1 food and 1 production to farms, mines and quarries', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    const farm = at(state, 5, 4);
    const camp = at(state, 4, 5);
    for (const tile of [farm, camp]) claimTile(state, city, tile);
    raiseImprovement(farm, 'farm', state.turn);
    raiseImprovement(camp, 'camp', state.turn);
    playerById(state, 0)!.techsResearched.push('improvedTools');
    bumpRevision(state);
    const extra = (tile: typeof farm) =>
      explainTileYield(tile, yieldContextFor(state, 0)).filter((line) => line.source.includes('Improved Tools'));
    expect(extra(farm)).toHaveLength(1);
    expect(extra(farm)[0]).toMatchObject({ food: 1, production: 1 });
    expect(extra(camp)).toEqual([]);
  });
});

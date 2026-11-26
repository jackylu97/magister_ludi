import { useFixtures } from './aiCardStampFixtures';
useFixtures();
/**
 * **The bot prices a card by its stamp** (bot batch BP3, `docs/flags.md`
 * (ooooooo), the B8 ruling; the faults are B3, B4 and B8 of
 * `docs/audit/bot-pass-3-card-values.md`).
 *
 * The ruling: where the sim can stamp a card on a copy of the seat's state
 * (`explainCardImpact`), the bot takes that figure as the card's pay now, and
 * keeps its own readings only for what a stamp cannot see. These are the core
 * claims, on one controlled economy position:
 *
 *   · the bot's stamp of a card is the sim's own stamp, to the last digit;
 *   · a stamped card is priced as its stamp and what the books cannot show, and
 *     nothing else;
 *   · an engine in a full council takes a chair of its own and benches nothing
 *     (fault B4);
 *   · a card that can never sit, a government, and a follower belief of a seat
 *     with no religion are not stamped (since bot batch BP5 a founder's follower
 *     and enhancer beliefs are, `aiBeliefChoice.test.ts`);
 *   · the stamp is remembered only while the board stands still.
 *
 * The same claims over many recorded positions, and the check that each effect
 * the bot reads as unseen leaves the books where they were, are the slow tier's
 * (`aiCardStamp.slow.test.ts`).
 */

import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { explainCard } from '../../src/ai/council';
import { foldTerms } from '../../src/ai/decision';
import {
  cardStampChair,
  explainBeyondStamp,
  explainCardEffects,
  explainCardStamp,
  stampSight,
} from '../../src/ai/value';
import { foundCityAt, refreshCityDerived } from '../../src/sim/cities';
import { FOLLOWER_BELIEF_IDS } from '../../src/sim/religionData';
import { type GameState, type Player, addBuilding, bumpRevision, foundedReligion, realPlayers } from '../../src/sim/state';
import { slotTypesOf } from '../../src/sim/statecraft';
import { chairFitFor } from '../../src/sim/statecraft/council';
import {
  type CardId,
  type OrderId,
  GOVERNMENT_IDS,
  ORDER_IDS,
  isBoon,
  isCharter,
  orderDef,
} from '../../src/sim/statecraftData';
import {
  amplifierAuditPosition,
  cardsToPrice,
  effectsOf,
  footprintOf,
  footprintsOf,
  meterAuditPosition,
  pairedWorkAuditPosition,
  shapeOf,
  stampOfTheSim,
} from './aiCardStampHelpers';
import { at, bareState } from './improvementHelpers';

/** A controlled economy avoids playing thirty bot turns just to price cards. */
let kept: GameState | undefined;
function board(): GameState {
  if (kept) return kept;
  const state = bareState(24, 14);
  state.turn = 31;
  for (const player of state.players) {
    for (const [row, population] of [[3, 6], [10, 3]] as const) {
      const city = foundCityAt(state, player.id, at(state, 3 + player.id * 12, row));
      city.population = city.largestSize = population;
      city.buildings.push('market', 'library', 'monument', 'workshop', 'temple');
      refreshCityDerived(state, city);
    }
  }
  bumpRevision(state);
  kept = state;
  return state;
}

function seats(state: GameState): Player[] {
  return realPlayers(state).filter((player) => !player.eliminated);
}

describe('the bot prices a card by its stamp', () => {
  it('measures the Personal Union with a seated shared Order that pays yields', () => {
    const state = amplifierAuditPosition();
    const player = state.players[0]!;
    const ctx = valueContext(state, player);
    const id = 'thePersonalUnion';
    expect(cardsToPrice(state, player)).toContain(id);
    const effect = effectsOf(id).find((entry) => entry.kind === 'cardTypeAmplifier')!;
    expect(stampSight(effect)).toBe('books');
    expect(footprintOf(ctx, id, effect)).toBeGreaterThan(0);
    const stamp = explainCardStamp(ctx, id);
    const sim = stampOfTheSim(state, player.id, id, ctx);
    expect(stamp).not.toBeNull();
    expect(sim).not.toBeNull();
    expect(stamp!.total).toBeCloseTo(sim!.worth, 9);
  });

  it.each([
    ['theGoodYears', 'happinessTierBoost'],
  ] as const)('measures %s in the controlled meter position', (id, shape) => {
    const state = meterAuditPosition();
    const player = state.players[0]!;
    const ctx = valueContext(state, player);
    expect(cardsToPrice(state, player)).toContain(id);
    const effect = effectsOf(id).find((entry) => shapeOf(entry) === shape)!;
    expect(stampSight(effect)).toBe('books');
    expect(footprintOf(ctx, id, effect)).toBeGreaterThan(0);
    const stamp = explainCardStamp(ctx, id);
    const sim = stampOfTheSim(state, player.id, id, ctx);
    expect(stamp).not.toBeNull();
    expect(sim).not.toBeNull();
    expect(stamp!.total).toBeCloseTo(sim!.worth, 9);
    expect(sim!.meterLinesOff).toEqual([]);
  });

  it('restores the live effects of a seated card after measuring its effects separately', () => {
    const state = amplifierAuditPosition();
    const ctx = valueContext(state, state.players[0]!);
    const id = 'theMonasteryLibraries';
    const effects = effectsOf(id);
    const before = explainCardStamp(ctx, id)!.total;
    expect(before).toBeGreaterThan(0);
    const [permission, science] = footprintsOf(ctx, id, effects);
    expect(permission).toBe(0);
    expect(science).toBeCloseTo(before, 9);
    expect(effectsOf(id)).toBe(effects);
    expect(explainCardStamp(ctx, id)!.total).toBeCloseTo(before, 9);
    expect(stampOfTheSim(state, 0, id, ctx)!.worth).toBeCloseTo(before, 9);
  });

  it('measures a Holy Site receiving the Old Academy bonus through the Monastic University', () => {
    const state = pairedWorkAuditPosition();
    const ctx = valueContext(state, state.players[0]!);
    const id = 'theMonasticUniversity';
    expect(cardsToPrice(state, state.players[0]!)).toContain(id);
    const stamp = explainCardStamp(ctx, id)!;
    expect(stamp.total).toBeGreaterThan(0);
    expect(stampOfTheSim(state, 0, id, ctx)!.worth).toBeCloseTo(stamp.total, 9);
    expect(footprintOf(ctx, id, effectsOf(id)[0]!)).toBeGreaterThan(0);
  });

  it('counts the Spirit Way income once when wonders receive work bonuses', () => {
    const state = bareState();
    const city = foundCityAt(state, 0, at(state, 3, 5));
    addBuilding(state, city, 'pyramids');
    const sc = state.players[0]!.statecraft;
    sc.orders = ['theMastersDomain', 'magisterialTheSpiritWay'];
    sc.slots = sc.orders.map((card) => ({ card, sealedUntil: 0 }));
    bumpRevision(state);
    const ctx = valueContext(state, state.players[0]!);
    const id = 'magisterialTheSpiritWay';
    const effects = effectsOf(id);
    expect(stampSight(effects[0]!)).toBe('books');
    const stamp = explainCardStamp(ctx, id)!;
    expect(stamp.total).toBeGreaterThan(0);
    expect(explainCardEffects(id, effects, ctx, 'stamp').total).toBeCloseTo(stamp.total, 9);
    expect(stampOfTheSim(state, 0, id, ctx)!.worth).toBeCloseTo(stamp.total, 9);
  });

  it('does not price a future death grant as recurring income', () => {
    const state = meterAuditPosition();
    const ctx = valueContext(state, state.players[0]!);
    const effect = effectsOf('theGloriousDead').find(entry => entry.kind === 'windfallRider')!;
    expect(stampSight(effect)).toBe('none');
    expect(footprintOf(ctx, 'theGloriousDead', effect)).toBe(0);
  });

  it('reads every card it stamps as the sim’s own stamp, card by card', () => {
    const state = board();
    let checked = 0;
    for (const player of seats(state)) {
      const ctx = valueContext(state, player);
      for (const id of cardsToPrice(state, player)) {
        const stamp = explainCardStamp(ctx, id);
        const sim = stampOfTheSim(state, player.id, id, ctx);
        if (stamp === null || sim === null) {
          expect({ id, bot: stamp === null, sim: sim === null }).toEqual({ id, bot: true, sim: true });
          continue;
        }
        checked += 1;
        expect(sim.meterLinesOff, id).toEqual([]);
        expect(Math.abs(stamp.total - sim.worth), id).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(sim.worth)));
        // Rule 5: the figure is the fold of the terms it prints.
        expect(foldTerms(stamp.terms), id).toBe(stamp.total);
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('prices a stamped card as its stamp and what the books cannot show, and nothing else', () => {
    const state = board();
    let checked = 0;
    for (const player of seats(state)) {
      const ctx = valueContext(state, player);
      for (const id of cardsToPrice(state, player)) {
        const stamp = explainCardStamp(ctx, id);
        if (stamp === null) continue;
        // A commission's reward and a charter's technology ride on top, as lumps.
        if (orderDefOrNull(id)?.commission !== undefined) continue;
        const priced = explainCardEffects(id, effectsOf(id), ctx, 'stamp');
        const beyond = explainBeyondStamp(effectsOf(id), ctx, id);
        expect(priced.total, id).toBe(foldTerms(priced.terms));
        expect(priced.terms[0]!.value, id).toBe(stamp.total);
        expect(priced.total, id).toBeCloseTo(stamp.total + beyond.total, 9);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('seats an engine in a chair of its own when every chair is full, and benches nothing', () => {
    const state = structuredClone(board());
    const player = seats(state)[0]!;
    const sc = player.statecraft;
    const layout = slotTypesOf(sc);
    const fit = chairFitFor(state, player.id);
    // Every chair full of a card that may sit there.
    const fillers = ORDER_IDS.filter(
      (id) => orderDef(id).retired !== true && !isBoon(id) && !isCharter(id) && orderDef(id).commission === undefined,
    );
    for (let index = 0; index < sc.slots.length; index++) {
      if (sc.slots[index] !== null) continue;
      const card = fillers.find((id) => fit(id, layout[index] ?? 'wildcard') && !sc.orders.includes(id))!;
      sc.orders.push(card);
      sc.slots[index] = { card, sealedUntil: state.turn };
    }
    bumpRevision(state);
    expect(sc.slots.every((slot) => slot !== null)).toBe(true);
    const engine = 'commerceOpenMarket' as OrderId;
    expect(sc.orders.includes(engine)).toBe(false);
    const ctx = valueContext(state, player);
    // The card's chair is a new one at the end of the council (the stamp's rule),
    // not the chair of a card it would push out.
    expect(cardStampChair(ctx, engine)).toBe(sc.slots.length);
    const sim = stampOfTheSim(state, player.id, engine, ctx)!;
    expect(explainCardStamp(ctx, engine)!.total).toBeCloseTo(sim.worth, 9);
    // So a gold engine on a board with no gold building is worth nothing, never
    // less: no seated card is taken off the books to make room for it.
    expect(explainCardStamp(ctx, engine)!.total).toBeGreaterThanOrEqual(0);
  });

  it('walks a card that can never sit, a government and a follower belief of a seat with no religion', () => {
    const state = board();
    const player = seats(state)[0]!;
    const ctx = valueContext(state, player);
    const boon = ORDER_IDS.find((id) => orderDef(id).retired !== true && isBoon(id))!;
    const charter = ORDER_IDS.find((id) => orderDef(id).retired !== true && isCharter(id))!;
    expect(explainCardStamp(ctx, boon)).toBeNull();
    expect(explainCardStamp(ctx, charter)).toBeNull();
    expect(explainCardStamp(ctx, GOVERNMENT_IDS[1]! as CardId)).toBeNull();
    // A follower belief sits on a founded religion's shelf, and this seat has none.
    expect(foundedReligion(state, player.id)).toBeUndefined();
    expect(explainCardStamp(ctx, FOLLOWER_BELIEF_IDS[0]! as CardId)).toBeNull();
    // The walk still prices them, as it did before the batch.
    expect(Number.isFinite(explainCard(player, boon, ctx).total)).toBe(true);
  });

  it('remembers a stamp only while the board stands still', () => {
    const state = structuredClone(board());
    const player = seats(state)[0]!;
    const ctx = valueContext(state, player);
    const id = cardsToPrice(state, player).find((card) => (explainCardStamp(ctx, card)?.total ?? 0) > 0)!;
    expect(id).toBeDefined();
    const first = explainCardStamp(ctx, id)!.total;
    // The same board: the same answer, and the same object behind it.
    expect(explainCardStamp(ctx, id)!.total).toBe(first);
    // A town is lost to the empire, announced as a writer announces it, and the
    // next ask reads the board as it now stands.
    const town = state.cities.find((city) => city.ownerId === player.id)!;
    town.population = 1;
    bumpRevision(state);
    const after = valueContext(state, player);
    const sim = stampOfTheSim(state, player.id, id, after)!;
    expect(explainCardStamp(after, id)!.total).toBeCloseTo(sim.worth, 9);
  });
});

function orderDefOrNull(id: CardId): ReturnType<typeof orderDef> | null {
  return (ORDER_IDS as readonly string[]).includes(id) ? orderDef(id as OrderId) : null;
}

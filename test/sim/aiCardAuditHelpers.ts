/** Audit real positions without running another bot game. Both callers use the same checks. */
import { cardImpactSheet } from '../../src/sim/cardImpact';
import { readingAtRest } from '../../src/sim/statecraft/evaluator';
import { valueContext } from '../../src/ai/bot';
import {
  explainCardEffects,
  explainBeyondStamp,
  explainCardStamp,
  explainEffects,
  faithTowns,
  stampSight,
  type ValueContext,
} from '../../src/ai/value';
import { restoreState } from '../../src/sim/game';
import { beliefPoolOf, isBeliefId } from '../../src/sim/religionData';
import { type GameState, realPlayers } from '../../src/sim/state';
import { type CardId, isOrderId, orderDef } from '../../src/sim/statecraftData';
import {
  amplifierAuditPosition,
  borrowedBonusAuditPosition,
  cardsToPrice,
  effectsOf,
  footprintsOf,
  largeTownAuditPosition,
  meterAuditPosition,
  commerceCountsAuditPosition, rangeReachAuditPosition,
  pairedWorkAuditPosition,
  shapeOf,
  stampOfTheSim,
} from './aiCardStampHelpers';

const NOTHING = 1e-6;

export interface Findings {
  stamped: number;
  stampOff: string[];
  meterLinesOff: string[];
  seenOff: string[];
  seenChecked: number;
  unseenChecked: number;
  unseenOff: string[];
  /** Per shape read as on the books: instances, instances that moved the books, and instances the walk prices today. */
  booksShapes: Map<string, { instances: number; moved: number; walked: number }>;
}

/** Give the audit private states so it can change them independently of the digest. */
export function auditPositions(snapshots: readonly string[]): GameState[] {
  const positions = snapshots.map((snapshot) => restoreState(snapshot));
  // Keep conditional meter coverage even when the played seats have no spare
  // happiness or no recent town losses. This private fixture is not a replay.
  positions.push(meterAuditPosition());
  positions.push(amplifierAuditPosition());
  positions.push(pairedWorkAuditPosition());
  positions.push(commerceCountsAuditPosition());
  positions.push(rangeReachAuditPosition());
  positions.push(largeTownAuditPosition());
  positions.push(borrowedBonusAuditPosition());
  return positions;
}

export interface CardAuditCase {
  state: GameState;
  playerId: number;
  cards: readonly CardId[];
}

/** Keep the exhaustive matrix available for investigations into a specific rules change. */
export function allCardCases(positions: readonly GameState[]): CardAuditCase[] {
  return positions.flatMap((state) => realPlayers(state)
    .filter((player) => !player.eliminated)
    .map((player) => ({ state, playerId: player.id, cards: cardsToPrice(state, player) })));
}

/**
 * Sample one seat per economy. Include its held cards and one example of each
 * effect shape it can price. Selection uses data only, never a calculated value,
 * so a broken evaluator cannot hide an effect by returning zero.
 */
export function representativeCardCases(positions: readonly GameState[]): CardAuditCase[] {
  return positions.flatMap((state, index) => {
    const players = realPlayers(state).filter((player) => !player.eliminated);
    const player = players[index % players.length];
    if (!player) return [];
    const seen = new Set<string>();
    const cards = cardsToPrice(state, player).filter((id) => {
      const shapes = effectsOf(id).map(shapeOf);
      if (shapes.length === 0) shapes.push('empty');
      const include = (isOrderId(id) && player.statecraft.orders.includes(id)) || shapes.some((shape) => !seen.has(shape));
      if (include) for (const shape of shapes) seen.add(shape);
      return include;
    });
    return [{ state, playerId: player.id, cards }];
  });
}

/** Both the routine sample and the optional full matrix run these same assertions. */
export async function checkCardCases(
  cases: readonly CardAuditCase[],
  progress?: (message: string) => void,
): Promise<Findings> {
  const findings: Findings = {
    stamped: 0,
    stampOff: [],
    meterLinesOff: [],
    seenOff: [],
    seenChecked: 0,
    unseenChecked: 0,
    unseenOff: [],
    booksShapes: new Map(),
  };
  for (const { state, playerId, cards: selected } of cases) {
    const started = Date.now();
    const player = state.players[playerId]!;
    progress?.(`context ${state.turn}/${player.id}`);
    const ctx = valueContext(state, player);
    const today = { ...ctx, chains: [], today: true } as ValueContext;
    const faith = faithTowns(ctx);
    // Only the normal card comparison reads this sheet. Temporary effect
    // loans finish before the next comparison, leaving its inputs unchanged.
    const sheet = cardImpactSheet(state, player.id);
    let cards = 0;
    for (const id of selected) {
      // Let Vitest deliver task reports during this CPU-heavy audit.
      // All temporary data edits finish before control leaves this loop.
      if (cards++ % 8 === 0) await new Promise<void>((resolve) => setTimeout(resolve, 0));
      progress?.(`card ${state.turn}/${player.id}/${id}`);
      const stamp = explainCardStamp(ctx, id);
      if (stamp === null) continue;
      const where = `${id} at turn ${state.turn}, seat ${player.id}`;
      // 1. The stamp is the sim's stamp.
      findings.stamped += 1;
      const sim = readingAtRest(() => stampOfTheSim(state, player.id, id, ctx, sheet))!;
      if (Math.abs(stamp.total - sim.worth) > 1e-9 * Math.max(1, Math.abs(sim.worth))) {
        findings.stampOff.push(`${where}: the bot reads ${stamp.total}, the stamp ${sim.worth}`);
      }
      for (const off of sim.meterLinesOff) findings.meterLinesOff.push(`${where}: ${off}`);
      const effects = effectsOf(id);
      // 2. A card the books show, with no promise, is priced at its stamp.
      if (isOrderId(id) && (orderDef(id).commission !== undefined || orderDef(id).charter !== undefined)) continue;
      const sights = effects.map((effect) => stampSight(effect));
      // Read each current effect once, before temporary rows invalidate caches.
      const todayValues = effects.map((effect) => readingAtRest(() => explainEffects([effect], today, id).total));
      if (effects.length > 0 && sights.every((sight) => sight === 'books')) {
        const faithPromise = isBeliefId(id) && beliefPoolOf(id) !== null && faith.expected > faith.following;
        const promised =
          faithPromise ||
          effects.some(
            (effect, index) => explainEffects([effect], ctx, id).total !== todayValues[index],
          );
        // **A belief's own promise, read as the bot reads it** (bot batch BP9).
        // `explainBeliefBeyond` prices a follower line opened to every town the
        // faith can expect to hold, on the seat's context against today's, so
        // the chains' promise of towns still to come shows there even when every
        // expected town follows already. The raw line's walk above cannot see
        // it, because the faith scope keeps the promised towns out. The first
        // position to show it was seat 5 of the duel at turn 121 (Feast Days),
        // in the game the BP9 bots play. Such a belief is not a card with no
        // promise, so it is not checked here.
        const pricedReading = promised ? null : explainCardEffects(id, effects, ctx, 'stamp');
        const beliefPromise =
          pricedReading !== null &&
          isBeliefId(id) &&
          pricedReading.terms.some((term) => term.label === 'what the books cannot show' && term.value !== 0);
        if (!promised && !beliefPromise) {
          findings.seenChecked += 1;
          // A rule priced by its share of the empire (`shareForecast`) adds what it is
          // expected to pay later on a line of its own. The rest must be the stamp,
          // so what the card pays now is still counted once.
          const later = explainBeyondStamp(effects, ctx, id).terms
            .filter((term) => term.label.endsWith(': what it is expected to pay later'))
            .reduce((sum, term) => sum + term.value, 0);
          const priced = pricedReading!.total - later;
          if (Math.abs(priced - stamp.total) > NOTHING) {
            findings.seenOff.push(`${where}: priced ${priced}, stamped ${stamp.total}`);
          }
        }
      }
      // 3 and 4. One effect at a time, lent alone to the card's row.
      const measured = effects.filter((effect) => stampSight(effect) !== 'own');
      const footprints = footprintsOf(ctx, id, measured, stamp.total);
      for (const [index, effect] of measured.entries()) {
        const sight = stampSight(effect);
        const footprint = footprints[index]!;
        if (sight === 'none') {
          findings.unseenChecked += 1;
          if (Math.abs(footprint) > NOTHING) {
            findings.unseenOff.push(`${where}: ${shapeOf(effect)} moves the books by ${footprint}`);
          }
          continue;
        }
        const shape = shapeOf(effect);
        const row = findings.booksShapes.get(shape) ?? { instances: 0, moved: 0, walked: 0 };
        row.instances += 1;
        if (Math.abs(footprint) > NOTHING) row.moved += 1;
        if (Math.abs(todayValues[effects.indexOf(effect)]!) > NOTHING) row.walked += 1;
        findings.booksShapes.set(shape, row);
      }
    }
    progress?.(`turn ${state.turn}, seat ${player.id}: ${cards} cards`);
    progress?.(`turn ${state.turn}: ${((Date.now() - started) / 1000).toFixed(1)} seconds`);
  }
  return findings;
}

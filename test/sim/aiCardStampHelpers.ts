/**
 * **The bot's card price against the card's stamp** — the readings both tiers
 * of the bot batch BP3 checks share (`aiCardStamp.test.ts` and
 * `aiCardStamp.slow.test.ts`). The ruling is `docs/flags.md` (ooooooo), B8:
 * where the sim can stamp a card on a copy of the seat's state, the bot takes
 * that figure as the card's pay now, and keeps its own readings only for what a
 * stamp cannot see.
 *
 * A helper module and not a test file, so importing it registers no test
 * (CLAUDE.md, "Commands & test discipline").
 */

import { hammerTerm, meterWeight, voiceWeight } from '../../src/ai/prices';
import { type ValueContext, explainCardStamp } from '../../src/ai/value';
import {
  type CardImpactSubject,
  type CardImpactSheet,
  cardImpactWorlds,
  explainCardImpact,
  foldCardImpact,
} from '../../src/sim/cardImpact';
import { claimTile, foundCityAt, ownedTiles } from '../../src/sim/cities';
import { raiseImprovement } from '../../src/sim/map';
import { authorityOf, happinessOf } from '../../src/sim/meters';
import { openPact } from '../../src/sim/pacts';
import { ALL_BELIEF_IDS, beliefDef, beliefPoolOf, isBeliefId } from '../../src/sim/religionData';
import { renownPerTurn } from '../../src/sim/renown';
import { discardSlates } from '../../src/sim/slate';
import { applyCommand } from '../../src/sim/commands';
import { type GameState, type Player, addBuilding, bumpRevision, createUnit, foundedReligion } from '../../src/sim/state';
import { expectedHandBags, forgetTheLaw } from '../../src/sim/statecraft';
import { neverSeatedError } from '../../src/sim/statecraft/council';
import {
  type CardEffect,
  type CardId,
  DECK_IDS,
  DOCTRINE_IDS,
  doctrineDef,
  isDoctrineId,
  isOrderId,
  orderDef,
  slotLayout,
} from '../../src/sim/statecraftData';
import { recordWarLoss } from '../../src/sim/warLosses';
import { at, bareState } from './improvementHelpers';

const VOICES = ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const;

/** The stamp's subject for a card of one of the three classes the bot stamps. */
export function subjectOf(id: CardId): CardImpactSubject {
  if (isOrderId(id)) return { kind: 'order', id };
  if (isDoctrineId(id)) return { kind: 'doctrine', id };
  if (isBeliefId(id)) return { kind: 'belief', id };
  throw new Error(`${id} is not a card the bot stamps`);
}

/**
 * **Every card a seat could be asked to price at this moment**, of the three
 * classes the bot stamps: the Orders its decks could deal next and the Orders it
 * holds that may take a chair, every live Doctrine of its decks, and every live
 * pantheon god. A seat that has founded a religion also prices every live
 * follower and enhancer belief, which the bot stamps since bot batch BP5. In the
 * order the data lists them, so two runs read the same list.
 */
export function cardsToPrice(state: GameState, player: Player): CardId[] {
  const sc = player.statecraft;
  const decks = player.decks.length > 0 ? player.decks : [...DECK_IDS];
  const ids: CardId[] = [];
  const seen = new Set<CardId>();
  const add = (id: CardId): void => {
    if (seen.has(id)) return;
    seen.add(id);
    ids.push(id);
  };
  for (const bag of expectedHandBags(state, player)) for (const id of bag) add(id);
  for (const id of sc.orders) add(id);
  for (const id of DOCTRINE_IDS) {
    const def = doctrineDef(id);
    if (def.retired === true || !def.decks.some((deck) => decks.includes(deck))) continue;
    add(id);
  }
  const founded = foundedReligion(state, player.id) !== undefined;
  for (const id of ALL_BELIEF_IDS) {
    if (beliefDef(id).retired === true) continue;
    if (beliefPoolOf(id) !== null && !founded) continue;
    add(id);
  }
  return ids.filter((id) => !isOrderId(id) || neverSeatedError(sc, id) === null);
}

/**
 * **The sim's own stamp of a card, in the bot's currency** — the figure the
 * bot's price must equal.
 *
 * The six voices are `foldCardImpact` of `explainCardImpact`, the stamp a card's
 * face prints. The two meters are what the meters' own folds read on the stamp's
 * two boards; the face prints them to a tenth (`meterMoved`), and the check holds
 * the printed line to that tenth separately. Renown is read on the same two boards,
 * because the face does not print it. The hammer premium is the bot's own rule for
 * every candidate that raises production (`hammerTerm`).
 *
 * `null` where the sim has no pair for the card.
 */
export function stampOfTheSim(
  state: GameState,
  playerId: number,
  id: CardId,
  ctx: ValueContext,
  sheet?: CardImpactSheet,
): { worth: number; meterLinesOff: string[] } | null {
  const subject = subjectOf(id);
  const worlds = cardImpactWorlds(state, playerId, subject);
  if (worlds === null) return null;
  const lines = explainCardImpact(state, playerId, subject, sheet);
  const fold = foldCardImpact(lines);
  let worth = 0;
  for (const voice of VOICES) worth += fold[voice] * voiceWeight(ctx, voice);
  const meterLinesOff: string[] = [];
  for (const meter of ['happiness', 'authority'] as const) {
    const read = meter === 'happiness' ? happinessOf : authorityOf;
    const moved = read(worlds.with, playerId) - read(worlds.without, playerId);
    const printed = lines.find((line) => line.kind === 'meter' && line.meter === meter)?.amount ?? 0;
    if (Math.abs(moved - printed) > 0.05 + 1e-9) meterLinesOff.push(`${meter} ${moved} against ${printed}`);
    worth += moved * meterWeight(ctx, meter);
  }
  worth += (renownPerTurn(worlds.with, playerId) - renownPerTurn(worlds.without, playerId)) * ctx.ai.weights.renown;
  const hammers = hammerTerm(fold.production, ctx);
  if (hammers !== null) worth += hammers.value;
  return { worth, meterLinesOff };
}

/** The row a card's effects live on, for the three classes the bot stamps. */
function rowOf(id: CardId): { effects: CardEffect[] } {
  if (isOrderId(id)) return orderDef(id);
  if (isDoctrineId(id)) return doctrineDef(id);
  if (isBeliefId(id)) return beliefDef(id);
  throw new Error(`${id} is not a card the bot stamps`);
}

/**
 * Restore the row and both caches after each measurement. Changing a data row
 * does not move the state revision. The live-effect cache has its own lifetime,
 * so clearing the yield cache alone can leave the previous effects in use.
 */
export function lendCardEffects(state: GameState, id: CardId, effects: readonly CardEffect[]): () => void {
  const row = rowOf(id);
  const before = row.effects;
  row.effects = [...effects];
  forgetTheLaw(state);
  discardSlates();
  return () => {
    row.effects = before;
    forgetTheLaw(state);
    discardSlates();
  };
}

/**
 * **What one effect alone puts on the empire's books**, in the bot's currency:
 * the card's stamp with only that effect on its row, less its stamp with no
 * effect at all. The card's own chair and every other card's reading of it are on
 * both sides, so they cancel, and what is left is the effect's own footprint.
 */
export function footprintOf(ctx: ValueContext, id: CardId, effect: CardEffect): number {
  return footprintsOf(ctx, id, [effect])[0]!;
}

/**
 * Compare each effect with the same empty card. The empty-card calculation is
 * expensive and does not change between effects. Restore the data after every
 * measurement so a failed calculation cannot affect another test.
 *
 * A caller that has already priced a single-effect card can reuse that price.
 * Only reuse it when the effect is the card's complete current effect list.
 */
export function footprintsOf(
  ctx: ValueContext,
  id: CardId,
  effects: readonly CardEffect[],
  completeStamp?: number,
): number[] {
  if (effects.length === 0) return [];
  const original = effectsOf(id);
  const reuseComplete = completeStamp !== undefined && original.length === 1 &&
    effects.length === 1 && effects[0] === original[0];
  let bare = 0;
  let undo = lendCardEffects(ctx.state, id, []);
  try {
    bare = explainCardStamp(ctx, id)?.total ?? 0;
  } finally {
    undo();
  }
  if (reuseComplete) return [completeStamp! - bare];
  return effects.map((effect) => {
    undo = lendCardEffects(ctx.state, id, [effect]);
    try {
      return (explainCardStamp(ctx, id)?.total ?? 0) - bare;
    } finally {
      undo();
    }
  });
}

/**
 * A short name for an effect's shape, for a failure message and for the count of
 * shapes the slow check has seen: the kind, and for the kinds that hold a family
 * of rules, the rule.
 */
export function shapeOf(effect: CardEffect): string {
  if (effect.kind === 'pays') {
    return `pays/${effect.where}/${effect.basis ?? 'flat'}${effect.stage !== undefined ? '/stage' : ''}`;
  }
  if (
    effect.kind === 'rule' ||
    effect.kind === 'rulePercent' ||
    effect.kind === 'metaRule' ||
    effect.kind === 'meterRule'
  ) {
    return `${effect.kind}/${effect.rule}`;
  }
  if (effect.kind === 'effectAmplifier') return `${effect.kind}/${effect.target}`;
  return effect.kind;
}

/** The effects on a card's row. */
export function effectsOf(id: CardId): readonly CardEffect[] {
  return rowOf(id).effects ?? [];
}

/**
 * Recorded games need not contain both spare happiness and a recent town loss.
 * This position exercises those conditions without changing the played games.
 * Population gives the happiness bonus enough science to survive yield rounding.
 */
export function meterAuditPosition(): GameState {
  const state = bareState();
  const city = foundCityAt(state, 0, at(state, 3, 5));
  foundCityAt(state, 1, at(state, 9, 5));
  city.population = 12;
  addBuilding(state, city, 'altar');
  recordWarLoss(state, 0, 1, 'town');
  bumpRevision(state);
  const player = state.players[0]!;
  const happiness = happinessOf(state, player.id);
  player.timed = [{
    card: 'theRoyalHousehold',
    effect: { kind: 'happiness', amount: 5 - happiness },
    expiresTurn: state.turn + 1,
  }];
  player.statecraft.orders.push('theGoodYears', 'theGloriousDead');
  bumpRevision(state);
  return state;
}

/** Keep amplifier coverage independent of the shared Orders a recorded game draws. */
export function amplifierAuditPosition(): GameState {
  const state = bareState();
  const city = foundCityAt(state, 0, at(state, 3, 5));
  addBuilding(state, city, 'altar');
  const sc = state.players[0]!.statecraft;
  sc.government = 'councilOfElders';
  const layout = slotLayout(sc.government);
  sc.slots = layout.map(() => null);
  sc.orders = ['theMonasteryLibraries', 'thePersonalUnion', 'theBuildersLodge'];
  sc.slots[layout.indexOf('civic')] = { card: 'theMonasteryLibraries', sealedUntil: 0 };
  bumpRevision(state);
  return state;
}

/** Keep work-substitution coverage even when no bot combines these Orders. */
export function pairedWorkAuditPosition(): GameState {
  const state = bareState();
  const city = foundCityAt(state, 0, at(state, 3, 5));
  const tile = ownedTiles(state, city).find((row) => row.col !== city.col || row.row !== city.row)!;
  raiseImprovement(tile, 'holySite', state.turn);
  city.workedTiles = [{ col: tile.col, row: tile.row }];
  const sc = state.players[0]!.statecraft;
  sc.government = 'councilOfElders';
  const layout = slotLayout(sc.government);
  sc.slots = layout.map(() => null);
  sc.orders = ['theOldAcademy', 'theMonasticUniversity'];
  sc.slots[layout.indexOf('economic')] = { card: 'theOldAcademy', sealedUntil: 0 };
  bumpRevision(state);
  return state;
}

/**
 * Two Commerce Doctrines of 2026-12-16 pay only beside other things: The
 * Laurion Leases needs a worked luxury hex and a card that pays for each gold
 * building, and The Colleganza needs a running trade route and the same card.
 * No recorded game is sure to hold all of these, so this position does.
 */
export function commerceCountsAuditPosition(): GameState {
  const state = bareState(30, 9);
  state.wars = [];
  const home = foundCityAt(state, 0, at(state, 3, 4));
  const other = foundCityAt(state, 0, at(state, 13, 4));
  home.population = 3;
  addBuilding(state, home, 'market');
  const tile = ownedTiles(state, home).find((row) => row.col !== home.col || row.row !== home.row)!;
  tile.resource = 'silk';
  raiseImprovement(tile, 'plantation', state.turn);
  home.workedTiles = [{ col: tile.col, row: tile.row }];
  const sc = state.players[0]!.statecraft;
  sc.government = 'councilOfElders';
  const layout = slotLayout(sc.government);
  sc.slots = layout.map(() => null);
  sc.orders = ['commercialEducation'];
  sc.slots[layout.indexOf('civic')] = { card: 'commercialEducation', sealedUntil: 0 };
  bumpRevision(state);
  const trader = createUnit(state, 0, 'trader', home.col, home.row);
  const started = applyCommand(state, { type: 'startRoute', playerId: 0, unitId: trader.id, fromCityId: home.id, toCityId: other.id });
  if (!started.ok) throw new Error(started.error);
  bumpRevision(state);
  return state;
}

/**
 * Empire Without End (the Expansionist build of 2026-12-18) lengthens the
 * range of cards that count towns within a range. Lent alone, the rule pays
 * only when the seat holds such a card and has a town between the old range
 * and the new one. No recorded game is sure to hold both, so this position
 * does: The Daughter Towns is seated, and the second town is eight hexes away.
 */
export function rangeReachAuditPosition(): GameState {
  const state = bareState(30, 9);
  foundCityAt(state, 0, at(state, 3, 4));
  foundCityAt(state, 0, at(state, 11, 4));
  const sc = state.players[0]!.statecraft;
  sc.government = 'councilOfElders';
  const layout = slotLayout(sc.government);
  sc.slots = layout.map(() => null);
  sc.orders = ['theDaughterTowns'];
  sc.slots[layout.indexOf('economic')] = { card: 'theDaughterTowns', sealedUntil: 0 };
  bumpRevision(state);
  return state;
}

/**
 * Four effects that change what one large town makes now. Each pays only beside
 * something the town already has, and the last recorded games had none of them:
 *
 *   - The Akritai needs a soldier beside the town, and a card that pays a
 *     garrisoned town (Sword and Plough is seated);
 *   - The High Towns needs a worked mountain (The Mountain Terraces is seated,
 *     so the town may work one without the Doctrine);
 *   - The Free Imperial Cities needs twelve citizens, a food surplus and an
 *     empire that is not unhappy;
 *   - a production bonus needs a matching item at the front of the queue. The
 *     Spear Makers is held and not seated, and the town trains a warrior.
 */
export function largeTownAuditPosition(): GameState {
  const state = bareState();
  const city = foundCityAt(state, 0, at(state, 5, 5));
  city.population = 12;
  const mountain = at(state, 5, 4);
  mountain.terrain = 'mountain';
  // Eight farms, so twelve citizens leave food to spare.
  const farms = ([[4, 5], [6, 5], [5, 6], [4, 4], [4, 6], [7, 5], [3, 5], [5, 7]] as const)
    .map(([col, row]) => at(state, col, row));
  for (const tile of [mountain, ...farms]) claimTile(state, city, tile);
  for (const tile of farms) raiseImprovement(tile, 'farm', state.turn);
  city.workedTiles = [mountain, ...farms].map(({ col, row }) => ({ col, row }));
  addBuilding(state, city, 'granary');
  city.queue = [{ kind: 'unit', id: 'warrior' }];
  createUnit(state, 0, 'warrior', 6, 5);
  const sc = state.players[0]!.statecraft;
  sc.government = 'councilOfElders';
  const layout = slotLayout(sc.government);
  sc.slots = layout.map(() => null);
  sc.orders = ['dominionSwordAndPlough', 'theMountainTerraces', 'theSpearMakers'];
  sc.slots[layout.indexOf('economic')] = { card: 'dominionSwordAndPlough', sealedUntil: 0 };
  sc.slots[layout.indexOf('civic')] = { card: 'theMountainTerraces', sealedUntil: 0 };
  bumpRevision(state);
  // An unhappy empire's growth stops, and then the town has no surplus to pay from.
  state.players[0]!.timed = [{
    card: 'theRoyalHousehold',
    effect: { kind: 'happiness', amount: 5 - happinessOf(state, 0) },
    expiresTurn: state.turn + 1,
  }];
  bumpRevision(state);
  return state;
}

/**
 * Three Doctrines that make something count as another thing, or lend another
 * seat's bonus. Each needs a second reader that no recorded game is sure to hold:
 *
 *   - The Canons of the Holy Sepulchre needs a building bought with faith, and a
 *     bonus for each faith building (this seat is patron of Armagh);
 *   - The Peregrini needs a great person's work, and a card that counts wonders
 *     (The Keepers of Wonders is seated);
 *   - The Concert of Europe needs an ally who is patron of a town whose bonus
 *     pays this seat (seat one is patron of Siena, which pays great works).
 */
export function borrowedBonusAuditPosition(): GameState {
  const state = bareState(30, 9);
  state.wars = [];
  const home = foundCityAt(state, 0, at(state, 3, 4));
  foundCityAt(state, 1, at(state, 13, 4));
  addBuilding(state, home, 'market', 'faith');
  const work = ownedTiles(state, home).find((row) => row.col !== home.col || row.row !== home.row)!;
  raiseImprovement(work, 'academy', state.turn);
  home.workedTiles = [{ col: work.col, row: work.row }];
  // Only the patron is read here, so the two towns have no city on the board.
  state.independents = (['armagh', 'siena'] as const).map((row, patron) => ({
    seat: -1, cityId: -1, row, age: 1, patron, courts: [],
  }));
  openPact(state, 0, 1).alliance = 'trade';
  const sc = state.players[0]!.statecraft;
  sc.government = 'councilOfElders';
  const layout = slotLayout(sc.government);
  sc.slots = layout.map(() => null);
  sc.orders = ['theKeepersOfWonders'];
  sc.slots[layout.indexOf('civic')] = { card: 'theKeepersOfWonders', sealedUntil: 0 };
  bumpRevision(state);
  return state;
}

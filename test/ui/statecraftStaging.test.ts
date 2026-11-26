/**
 * The Statecraft screen's staging layer, which is the one part of that screen
 * that can be quietly wrong on every arrangement at once.
 *
 * There is no jsdom in this suite (see `test/ui/yieldMark.test.ts`), which is
 * exactly why `statecraftStaging.ts` is a module rather than a handful of
 * closures inside the screen: the interesting claims here are arithmetic, not
 * markup. Three of them, and each has a failure that looks fine on screen:
 *
 *   · **The diff's order.** Every `unslotOrder` before every `slotOrder`. A
 *     batch that slots first is a batch whose second half the reducer refuses,
 *     and the screen would have looked right the whole time it was building it.
 *   · **The refusals are the reducer's.** `placeError`/`removeError` *are*
 *     `slotOrderError`/`unslotOrderError` asked of the arrangement, so a staged
 *     office answers what the real one would answer if it were already true.
 *   · **The round trip.** Applying the diff to a real `GameState` produces
 *     exactly the arrangement the player was looking at — which is the whole
 *     promise Confirm makes.
 */

import { describe, expect, it } from 'vitest';
import { typedChiefdomInThisBlock } from '../sim/chiefdomHelpers';

import type { Command } from '../../src/sim/commands';
import { dispatch } from '../../src/sim/game';
import { type GameState, bumpRevision } from '../../src/sim/state';
import type { GovernmentId, OrderId } from '../../src/sim/statecraftData';
import { ORDER_IDS, orderDef, orderIsDealt, orderType, slotLayout } from '../../src/sim/statecraftData';
import { chairMisfitRefusal, sealRemaining } from '../../src/sim/statecraft';
import {
  type StagedSlots,
  changedOffices,
  diff,
  place,
  placeError,
  remove,
  removeError,
  councilDiff,
  sameChairs,
  stage,
  stagedFit,
  stagedState,
  validate,
} from '../../src/ui/statecraftStaging';
import { game } from '../sim/statecraftHelpers';

/** Puts a card in the collection, as a draft would have. `statecraft.test.ts`'s. */
function grant(state: GameState, playerId: number, id: OrderId): void {
  state.players[playerId]!.statecraft.orders.push(id);
}

/**
 * The fixture's government: one carrying **two wildcard offices**.
 *
 * The Priest-King until batch C2, when the typed chairs came back and every
 * tier-4 and tier-10 government kept a single Wildcard chair; Imperium is a
 * tier-18 government with two.
 */
const FIXTURE: GovernmentId = 'imperium';

/**
 * Seats the empire under the fixture's government.
 *
 * The chiefdom has typed offices and one wildcard, so nothing a player holds can
 * move between two of them, and "a move produces unslot then slot" is not a
 * sentence that can be said about it. Set directly rather than adopted, because
 * adoption also re-seats the council and this is a fixture, not a chapter
 * break.
 */
function seatFixture(state: GameState, playerId: number): void {
  const sc = state.players[playerId]!.statecraft;
  sc.government = FIXTURE;
  sc.slots = slotLayout(FIXTURE).map(() => null);
}

/**
 * The **wildcard** offices of the fixture's government, by index — derived
 * rather than written down.
 *
 * These were the literals 2 and 3 until the master-list cut of 2026-08-28 gave
 * every government a new triple and the Priest-King's spread moved under them
 * (1/1/2 → 1/2/2), which shifted both wildcards by one and broke four tests that
 * were about staging rather than about the table. What these tests need is "two
 * offices that take either card", so they ask the layout for them.
 */
// **Typed again since batch C2.** The decks rework had made every office a
// wildcard, so this list was the offices other than the first; with typed
// chairs back it is the wildcard offices once more, which take any card.
const WILD: number[] = slotLayout(FIXTURE)
  .map((type, index) => (type === 'wildcard' ? index : -1))
  .filter((index) => index >= 0);

/** An empty arrangement of the fixture's shape — what `occupants` compares to. */
function emptySlots(): (OrderId | null)[] {
  return slotLayout(FIXTURE).map(() => null);
}

/** The live slots of one seat. What every function here is a diff against. */
function live(state: GameState, playerId = 0) {
  return state.players[playerId]!.statecraft.slots;
}

/** The cards in an arrangement, by office. The shape every assertion compares. */
function occupants(slots: StagedSlots | ReturnType<typeof live>): (OrderId | null)[] {
  return slots.map((slot) => slot?.card ?? null);
}

describe('staging an arrangement', () => {
  it('starts as a copy of the law, and a copy of the law is no change at all', () => {
    const g = game();
    seatFixture(g.state, 0);
    grant(g.state, 0, 'dominionBloodedSpears');
    dispatch(g, { type: 'slotOrder', playerId: 0, cardId: 'dominionBloodedSpears', slotIndex: 0 } as Command);

    const staged = stage(live(g.state));
    expect(occupants(staged)).toEqual(occupants(live(g.state)));
    // The property Revert and "closing a screen you only read" both rely on.
    expect(diff(live(g.state), staged, 0)).toEqual([]);
    expect(changedOffices(live(g.state), staged)).toBe(0);
    expect(validate(g.state, 0, staged)).toBeNull();
    // Nothing this session put there — a staged card is the only thing that is
    // "unconfirmed", and a freshly taken copy contains none.
    expect(staged.every((slot) => slot === null || !slot.staged)).toBe(true);
  });

  it('empties and fills offices without touching the game', () => {
    const g = game();
    seatFixture(g.state, 0);
    grant(g.state, 0, 'dominionBloodedSpears');
    const before = occupants(live(g.state));

    let staged = stage(live(g.state));
    staged = place(staged, WILD[0]!, 'dominionBloodedSpears', g.state.turn);
    const filled = emptySlots();
    filled[WILD[0]!] = 'dominionBloodedSpears';
    expect(occupants(staged)).toEqual(filled);
    expect(staged[WILD[0]!]!.staged).toBe(true);
    // The law has not heard about any of it.
    expect(occupants(live(g.state))).toEqual(before);

    staged = remove(staged, WILD[0]!);
    expect(occupants(staged)).toEqual(before);
    expect(diff(live(g.state), staged, 0)).toEqual([]);
  });
});

describe('the diff', () => {
  it('moves a card between offices as unslot then slot, in that order', () => {
    const g = game();
    seatFixture(g.state, 0);
    grant(g.state, 0, 'dominionBloodedSpears');
    dispatch(g, { type: 'slotOrder', playerId: 0, cardId: 'dominionBloodedSpears', slotIndex: 0 } as Command);
    // The seal has to be off before a card may leave — that is the sim's rule
    // and staging does not get a second opinion about it.
    g.state.turn = live(g.state)[0]!.sealedUntil;

    let staged = stage(live(g.state));
    staged = remove(staged, 0);
    staged = place(staged, WILD[0]!, 'dominionBloodedSpears', g.state.turn);

    expect(diff(live(g.state), staged, 0)).toEqual([
      { type: 'unslotOrder', playerId: 0, slotIndex: 0 },
      { type: 'slotOrder', playerId: 0, cardId: 'dominionBloodedSpears', slotIndex: WILD[0]! },
    ]);
    // Two offices changed, which is what the screen prints beside Confirm.
    expect(changedOffices(live(g.state), staged)).toBe(2);
  });

  it('puts every unslot before every slot, even when they interleave by office', () => {
    const g = game();
    seatFixture(g.state, 0);
    grant(g.state, 0, 'dominionBloodedSpears');
    grant(g.state, 0, 'theFieldMass');
    // Both in wildcard offices, which is what makes a swap sayable: a wildcard
    // office takes either card, so the only thing that can refuse the batch is
    // the order it is sent in.
    dispatch(g, { type: 'slotOrder', playerId: 0, cardId: 'dominionBloodedSpears', slotIndex: WILD[0]! } as Command);
    dispatch(g, { type: 'slotOrder', playerId: 0, cardId: 'theFieldMass', slotIndex: WILD[1]! } as Command);
    g.state.turn = live(g.state)[WILD[0]!]!.sealedUntil;

    // The swap: each card into the other's office. Emitted office-first this
    // would be slot-into-an-occupied-office on the very first command.
    let staged = stage(live(g.state));
    staged = remove(staged, WILD[0]!);
    staged = remove(staged, WILD[1]!);
    staged = place(staged, WILD[1]!, 'dominionBloodedSpears', g.state.turn);
    staged = place(staged, WILD[0]!, 'theFieldMass', g.state.turn);

    const commands = diff(live(g.state), staged, 0);
    expect(commands.map((command) => command.type)).toEqual([
      'unslotOrder',
      'unslotOrder',
      'slotOrder',
      'slotOrder',
    ]);
    // …and it is a batch the simulation actually takes, in that order.
    expect(validate(g.state, 0, staged)).toBeNull();
  });

  it('is empty for an arrangement nobody touched', () => {
    const g = game();
    seatFixture(g.state, 0);
    grant(g.state, 0, 'dominionBloodedSpears');
    dispatch(g, { type: 'slotOrder', playerId: 0, cardId: 'dominionBloodedSpears', slotIndex: 0 } as Command);
    expect(diff(live(g.state), stage(live(g.state)), 0)).toEqual([]);
  });
});

describe('the refusals are the reducer’s own', () => {
  // Built on the chiefdom's typed chairs before batch DS9 (`chiefdomHelpers.ts`).
  typedChiefdomInThisBlock();

  it('refuses to empty a sealed office, with the sentence and the count', () => {
    const g = game();
    seatFixture(g.state, 0);
    grant(g.state, 0, 'dominionBloodedSpears');
    dispatch(g, { type: 'slotOrder', playerId: 0, cardId: 'dominionBloodedSpears', slotIndex: 0 } as Command);
    expect(sealRemaining(g.state, live(g.state)[0])).toBeGreaterThan(0);

    const staged = stage(live(g.state));
    const problem = removeError(g.state, 0, staged, 0);
    expect(problem).toContain('Blooded Spears is sealed for');
    // And an arrangement that emptied it anyway — a stale screen, a seal that
    // was free a moment ago — is refused with that same sentence rather than
    // being sent and bounced.
    expect(validate(g.state, 0, remove(staged, 0))).toBe(problem);
  });

  it('refuses a card the office cannot take, in the reducer’s own sentence', () => {
    // **Typed again since batch C2.** The decks rework had made every chair
    // universal and this test pinned the opposite claim; with typed chairs
    // back it pins the refusal once more. The chiefdom's first office is a
    // military chair and a Wildcard card fits only a Wildcard chair.
    const g = game();
    const wild = ORDER_IDS.find((id) => orderIsDealt(id) && orderType(id) === 'wildcard')!;
    expect(wild, 'a dealt Wildcard card').toBeDefined();
    grant(g.state, 0, wild);
    const staged = stage(live(g.state));
    const sentence = chairMisfitRefusal(wild, 0, 'military');
    expect(sentence).toContain('fits only a wildcard chair');
    expect(placeError(g.state, 0, staged, wild, 0)).toBe(sentence);
    // Staged past the guard anyway, `validate` is the same sentence again.
    expect(validate(g.state, 0, place(staged, 0, wild, g.state.turn))).toBe(sentence);
    // A Military card fits the Military chair.
    grant(g.state, 0, 'theFieldMass');
    expect(orderType('theFieldMass')).toBe('military');
    expect(placeError(g.state, 0, staged, 'theFieldMass', 0)).toBeNull();
  });

  it('refuses the same Order twice, and an office that is already occupied', () => {
    const g = game();
    seatFixture(g.state, 0);
    grant(g.state, 0, 'dominionBloodedSpears');
    grant(g.state, 0, 'theFieldMass');
    const staged = place(stage(live(g.state)), WILD[0]!, 'dominionBloodedSpears', g.state.turn);
    // A card staged into one office cannot be staged into a second — the
    // reducer's rule, read off the arrangement rather than off the law.
    expect(placeError(g.state, 0, staged, 'dominionBloodedSpears', WILD[1]!)).toContain('already slotted');
    // And a staged office is occupied, exactly as a slotted one is.
    expect(placeError(g.state, 0, staged, 'theFieldMass', WILD[0]!)).toContain('already holds');
  });

  it('asks about the arrangement, not the law: an office emptied in staging takes a card', () => {
    const g = game();
    seatFixture(g.state, 0);
    grant(g.state, 0, 'dominionBloodedSpears');
    grant(g.state, 0, 'theFieldMass');
    dispatch(g, { type: 'slotOrder', playerId: 0, cardId: 'dominionBloodedSpears', slotIndex: WILD[0]! } as Command);
    g.state.turn = live(g.state)[WILD[0]!]!.sealedUntil;

    const staged = stage(live(g.state));
    // The live office holds Blooded Spears, so the live rule refuses…
    expect(placeError(g.state, 0, staged, 'theFieldMass', WILD[0]!)).toContain('already holds');
    // …and the staged one, emptied a click ago, does not.
    expect(placeError(g.state, 0, remove(staged, WILD[0]!), 'theFieldMass', WILD[0]!)).toBeNull();
  });
});

describe('confirming', () => {
  it('keeps the live history when a card returns to its original chair', () => {
    const g = game();
    seatFixture(g.state, 0);
    const chair = WILD[0]!;
    const history = {
      card: 'dominionBloodedSpears' as const,
      sealedUntil: g.state.turn,
      rerollsSeen: 2,
      nextFiresTurn: g.state.turn + 3,
      firePeriod: 5,
    };
    live(g.state)[chair] = history;
    grant(g.state, 0, history.card);

    const staged = stage(live(g.state));
    expect(staged[chair]).toEqual({ ...history, staged: false });
    const unchanged = stagedState(g.state, 0, staged);
    expect(live(unchanged)).toEqual(live(g.state));
    expect(live(unchanged)[chair]).not.toBe(history);

    const removed = remove(staged, chair);
    expect(live(stagedState(g.state, 0, removed))[chair]).toBeNull();
    history.rerollsSeen++;
    const restored = place(removed, chair, history.card, g.state.turn);
    expect(councilDiff(g.state, 0, restored)).toEqual([]);
    expect(live(stagedState(g.state, 0, restored))[chair]).toEqual({
      ...history,
      rerollsSeen: 3,
    });
    expect(live(g.state)[chair]).toBe(history);
    expect(staged[chair]?.rerollsSeen).toBe(2);
  });

  it('applies to exactly the arrangement the player was looking at', () => {
    const g = game();
    seatFixture(g.state, 0);
    grant(g.state, 0, 'dominionBloodedSpears');
    grant(g.state, 0, 'theFieldMass');
    grant(g.state, 0, 'theWagonTrains');
    dispatch(g, { type: 'slotOrder', playerId: 0, cardId: 'dominionBloodedSpears', slotIndex: 0 } as Command);
    const original = live(g.state)[0]!;
    g.state.turn = original.sealedUntil;
    Object.assign(original, { rerollsSeen: 3, nextFiresTurn: g.state.turn + 2, firePeriod: 5 });

    // One card moved, one taken out of the collection into a wildcard office.
    let staged = stage(live(g.state));
    staged = remove(staged, 0);
    staged = place(staged, WILD[1]!, 'dominionBloodedSpears', g.state.turn);
    staged = place(staged, 0, 'theFieldMass', g.state.turn);
    const wanted = occupants(staged);
    const preview = live(stagedState(g.state, 0, staged));
    expect(preview[0]).toEqual({ card: 'theFieldMass', sealedUntil: g.state.turn });
    expect(preview[WILD[1]!]).toEqual({ card: 'dominionBloodedSpears', sealedUntil: g.state.turn });
    expect(live(g.state)[0]).toBe(original);

    expect(validate(g.state, 0, staged)).toBeNull();
    for (const command of diff(live(g.state), staged, 0)) {
      expect(dispatch(g, command as Command).ok).toBe(true);
    }
    expect(occupants(live(g.state))).toEqual(wanted);
    expect(live(g.state)).toEqual(preview.map((slot, index) =>
      slot === null ? null : { ...slot, sealedUntil: live(g.state)[index]!.sealedUntil },
    ));
    // And the seals are the reducer's, stamped on the way in — staging never
    // decided how long one lasts.
    expect(sealRemaining(g.state, live(g.state)[WILD[1]!])).toBeGreaterThan(0);
    // The arrangement is now the law, so re-staging it is a no-op.
    expect(diff(live(g.state), stage(live(g.state)), 0)).toEqual([]);
  });

  it('leaves the game untouched when nothing was staged', () => {
    const g = game();
    seatFixture(g.state, 0);
    grant(g.state, 0, 'dominionBloodedSpears');
    const before = occupants(live(g.state));
    const staged = stage(live(g.state));
    expect(diff(live(g.state), staged, 0)).toEqual([]);
    expect(occupants(live(g.state))).toEqual(before);
  });
});

describe('an arrangement belongs to the chairs it was laid out against', () => {
  /**
   * Batch C2b: the screen re-takes a staged arrangement when the chairs change,
   * and the count alone is not the question. War Chief and the Council of
   * Elders both seat five, in different types, so an arrangement carried from
   * one to the other would put cards in chairs they may not fit.
   */
  it('is the same council only with the same types, chair by chair', () => {
    const warChief = slotLayout('warChief');
    const elders = slotLayout('councilOfElders');
    expect(warChief).toHaveLength(elders.length);
    expect(sameChairs(warChief, [...warChief])).toBe(true);
    expect(sameChairs(warChief, elders)).toBe(false);
    // A chair a leader or a card opens is a chair more, and that is a change.
    expect(sameChairs(warChief, [...warChief, 'wildcard'])).toBe(false);
    // Nothing recorded is never the same as a council.
    expect(sameChairs(null, warChief)).toBe(false);
  });
});

/**
 * **The Mixed Constitution in staging** (Magisterial batch MG12). While the
 * card sits in a chair, every card of its holder fits every chair, and when
 * it leaves, the reducer re-seats the council at once. So the diff seats the
 * cards the plain rule seats first, and takes out a card only the wider fit
 * seats first; and `validate` meets the council the reducer re-seated.
 */
describe('The Mixed Constitution in staging', () => {
  // Built on the chiefdom's typed chairs before batch DS9 (`chiefdomHelpers.ts`).
  typedChiefdomInThisBlock();

  const MIXED = 'theMixedConstitution' as OrderId;
  /** The first dealt civic cards, in table order. */
  const civic = (count: number): OrderId[] =>
    ORDER_IDS.filter(
      (id) => orderIsDealt(id) && orderType(id) === 'civic' && orderDef(id).commission === undefined,
    ).slice(0, count);

  it('seats the card before a card only it lets sit in a chair, in one Confirm', () => {
    // The chiefdom: Military, Economic, Wildcard.
    const g = game();
    const [priest] = civic(1);
    grant(g.state, 0, MIXED);
    grant(g.state, 0, priest!);
    let staged = stage(live(g.state));
    // The civic card does not fit the military chair until the card is staged.
    expect(placeError(g.state, 0, staged, priest!, 0)).not.toBeNull();
    expect(stagedFit(g.state, 0, staged)(priest!, 'military')).toBe(false);
    staged = place(staged, 2, MIXED, g.state.turn);
    expect(placeError(g.state, 0, staged, priest!, 0)).toBeNull();
    expect(stagedFit(g.state, 0, staged)(priest!, 'military')).toBe(true);
    staged = place(staged, 0, priest!, g.state.turn);
    // In office order the civic card would come first and be refused.
    expect(diff(live(g.state), staged, 0).map((command) => command.slotIndex)).toEqual([0, 2]);
    expect(councilDiff(g.state, 0, staged)).toEqual([
      { type: 'slotOrder', playerId: 0, cardId: MIXED, slotIndex: 2 },
      { type: 'slotOrder', playerId: 0, cardId: priest, slotIndex: 0 },
    ]);
    expect(validate(g.state, 0, staged)).toBeNull();
    for (const command of councilDiff(g.state, 0, staged)) {
      expect(dispatch(g, command as Command).ok).toBe(true);
    }
    expect(occupants(live(g.state))).toEqual([priest, null, MIXED]);
  });

  it('takes out a card only it lets sit in a chair before the card itself', () => {
    const g = game();
    const [priest, scribe] = civic(2);
    const sc = g.state.players[0]!.statecraft;
    for (const id of [MIXED, priest!, scribe!]) grant(g.state, 0, id);
    sc.slots = [
      { card: priest!, sealedUntil: 0 },
      { card: scribe!, sealedUntil: 0 },
      { card: MIXED, sealedUntil: 0 },
    ];
    bumpRevision(g.state);
    // Both taken out: the civic card in the economic chair first, the card last.
    const staged = remove(remove(stage(live(g.state)), 2), 1);
    const commands = councilDiff(g.state, 0, staged);
    expect(commands).toEqual([
      { type: 'unslotOrder', playerId: 0, slotIndex: 1 },
      { type: 'unslotOrder', playerId: 0, slotIndex: 2 },
    ]);
    expect(validate(g.state, 0, staged)).toBeNull();
    for (const command of commands) expect(dispatch(g, command as Command).ok).toBe(true);
    // The civic card left in the military chair is re-seated by the reducer,
    // into the Wildcard chair the card left.
    expect(occupants(live(g.state))).toEqual([null, null, priest]);
  });

  it('takes the card out last even from a chair the plain rule refuses it', () => {
    // After an adoption under it, the card may sit in a typed chair. Taken out
    // with a civic card from a later typed chair, it still goes last, or the
    // reducer would move the civic card before its own unslot.
    const g = game();
    const [priest] = civic(1);
    const [trader] = ORDER_IDS.filter((id) => orderIsDealt(id) && orderType(id) === 'economic').slice(0, 1);
    const sc = g.state.players[0]!.statecraft;
    for (const id of [MIXED, priest!, trader!]) grant(g.state, 0, id);
    sc.slots = [{ card: MIXED, sealedUntil: 0 }, { card: priest!, sealedUntil: 0 }, { card: trader!, sealedUntil: 0 }];
    bumpRevision(g.state);
    const staged = remove(remove(stage(live(g.state)), 0), 1);
    expect(diff(live(g.state), staged, 0).map((command) => command.slotIndex)).toEqual([0, 1]);
    const commands = councilDiff(g.state, 0, staged);
    expect(commands.map((command) => command.slotIndex)).toEqual([1, 0]);
    expect(validate(g.state, 0, staged)).toBeNull();
    for (const command of commands) expect(dispatch(g, command as Command).ok).toBe(true);
    expect(occupants(live(g.state))).toEqual([null, null, trader]);
  });

  it('validates against the council the reducer re-seats when the card leaves', () => {
    const g = game();
    const [priest] = civic(1);
    const wild = ORDER_IDS.find((id) => orderIsDealt(id) && orderType(id) === 'wildcard' && id !== MIXED)!;
    const sc = g.state.players[0]!.statecraft;
    for (const id of [MIXED, priest!, wild]) grant(g.state, 0, id);
    sc.slots = [{ card: priest!, sealedUntil: 0 }, null, { card: MIXED, sealedUntil: 0 }];
    bumpRevision(g.state);
    // Take the card out and put another Wildcard card in its chair. The
    // reducer re-seats the civic card into that chair first, so the second
    // command meets an occupied chair, and Confirm says so in its own words.
    const staged = place(remove(stage(live(g.state)), 2), 2, wild, g.state.turn);
    expect(validate(g.state, 0, staged)).toBe(`Slot 3 already holds ${orderDef(priest!).name}`);
  });
});

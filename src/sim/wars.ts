/**
 * Who is at war with whom, and who may not declare on whom yet — the register
 * and its readings, and nothing that *does* anything.
 *
 * The whole of the war state is two arrays on `GameState`, and both are
 * **symmetric pair relations**: one row per unordered pair, written with the
 * lower player id in `a`. There is no per-seat list, no mirrored copy and no
 * "who declared on me" — a war is a fact about two empires, so it is stored
 * once and asked from either side (`docs/war-diplomacy.md`, section 1).
 *
 * Why this is a leaf
 * ------------------
 * `atWar` is read by the movement evaluator, by the combat planner and by the
 * raid gate — three of the lowest modules in the simulation — so it may import
 * nothing that imports them. It imports `state.ts` and the rule book and stops
 * there, exactly as `roads.ts` does one system over, and the verbs that
 * *change* the register live a layer up in `diplomacy.ts` where they can reach
 * `arriveOnTile` and the trade rules. `state.ts` names the two shapes below in
 * a **type-only** import, which is the documented exception: nothing runs
 * across that arrow.
 *
 * The wild is never in the register
 * ---------------------------------
 * A barbarian has no diplomacy, no seat at any table and nothing to sign, and
 * the rule the whole game already plays by is that it fights everybody. So
 * there is no row for it, ever, and `atWar` says *true* for it without looking
 * — which is what makes every gate downstream of this file a single clause
 * (`if (!atWar(...)) refuse`) that leaves the wild exactly as it was. A row
 * naming the wild is not "a war"; it is a corrupt save, and `declareWarError`
 * is where it is refused.
 *
 * Nothing here counts down
 * ------------------------
 * `Truce.untilTurn` is an **absolute** turn compared against `state.turn`, the
 * discipline `TimedEffect` states and `SlottedOrder.sealedUntil` keeps: a truce
 * that has run out is already inert, and `pruneTruces` is a broom rather than a
 * clock — deleting nothing would change no outcome, which is exactly what makes
 * it safe to run anywhere in the pipeline.
 */

import { RULES } from './rulesData';
import { type GameState, playerById } from './state';
// Type-only in one direction, values in the other: `deals.ts` is the leaf that
// owns the terms vocabulary and imports nothing from here, so naming its shapes
// costs this file nothing at load. `termsKey` is a value and is imported as
// one — it is `deals.ts`' own comparison, not a second implementation here.
import { type DealTerms, type PeaceTerms, termsKey } from './deals';

/**
 * One live war, as the unordered pair it is.
 *
 * `a < b` always, which is not a convention but the *key*: it is what makes
 * "is there a row for this pair" one comparison rather than two, and what makes
 * a second row for the same pair impossible to write by accident. `openWar`
 * below is the only place a row is built, and it orders the pair itself.
 *
 * `declaredTurn` is kept for the sentence a screen says ("at war since …") and
 * for nothing else — no rule anywhere reads it, and a war does not get worse
 * with age in v1.
 *
 * `offers` is the standing white-peace proposals on this war, as a **sorted
 * list of player ids** — the key is *absent* while nobody has offered, so a war
 * nobody is suing over serialises exactly as one from before peace existed.
 * Sorted rather than in offer order because nothing about the outcome may
 * depend on who spoke first: peace resolves when *both* ids are here, which is
 * a set question, and a list that recorded the order would be recording
 * something no rule is allowed to read.
 */
export interface WarState {
  a: number;
  b: number;
  declaredTurn: number;
  offers?: number[];
  /**
   * The **paper on the table**, when somebody has put one there: what each side
   * hands over if this peace is signed (`PeaceTerms` in `deals.ts`).
   *
   * Absent for a white peace, which is every peace P1 could make and still the
   * common one — so a war nobody is bargaining over serialises exactly as it
   * did before terms existed.
   *
   * One paper per war and not one per seat, and that is the whole shape of
   * peace-with-terms: a white peace is symmetric (two flags, and the sorted
   * list above deliberately forgets who spoke first), but a bargain is not —
   * one empire writes it and the other signs it. So the row records *whose*
   * paper it is, a bare offer means "I sign what is on the table", and a
   * counter-offer replaces the paper and voids the signature that was on it
   * (`setPeaceOffer`). Nothing about the *order* of two signatures is read;
   * what is read is which paper they are both on.
   */
  terms?: PeaceTerms;
  /**
   * **The towns each side took by force during this war** (Dominion batch D6),
   * one row for each capture, in the order they happened. Written only by
   * `recordWarCapture`, which `captureCity` (`combat.ts`) calls. Read when the
   * war ends (`warSpoils`): War Reparations, Commission: A Victor's Peace.
   * Absent until the first capture, so a war with none serialises as before.
   */
  taken?: { by: number; cityId: number }[];
  /**
   * **The other side's hexes each side pillaged during this war** (Dominion
   * batch D6, Danegeld). One row for each side that has pillaged. Written only
   * by `recordWarPillage`, which the pillage payment (`payPillage`,
   * `improvements.ts`) calls for every hex, The Horde's spread included (the
   * triage's reading 5). Absent until the first pillage.
   */
  pillaged?: { by: number; hexes: number }[];
}

/**
 * One truce: this pair may not go to war again until `untilTurn`.
 *
 * `WarState`'s twin in shape and its opposite in meaning, and a separate array
 * rather than a flag on a war for the plainest reason — a truce exists exactly
 * when a war does not. `untilTurn` is absolute (see the module docblock).
 */
export interface Truce {
  a: number;
  b: number;
  untilTurn: number;
}

/** The pair, ordered — the key every row in both registers is written with. */
function pair(x: number, y: number): { a: number; b: number } {
  return x <= y ? { a: x, b: y } : { a: y, b: x };
}

/**
 * The war row for this pair, or `undefined`.
 *
 * Asked by anything that wants to *say* something about the war (since when,
 * who has offered peace); anything that only wants to know whether blows are
 * legal asks `atWar`, which answers for the wild as well.
 */
export function warBetween(state: GameState, x: number, y: number): WarState | undefined {
  const { a, b } = pair(x, y);
  for (const war of state.wars) {
    if (war.a === a && war.b === b) return war;
  }
  return undefined;
}

/**
 * **THE** question every gate in the simulation asks: may these two empires do
 * violence to each other?
 *
 * Three clauses in precedence, and each is one sentence of the ruling:
 *
 *   · **Nobody is at war with themselves.** A seat's own pieces and ground are
 *     never a legal target, and this is where that is said once rather than in
 *     each of the four gates.
 *   · **The wild is at war with everybody, always.** No row, no declaration, no
 *     peace — see the module docblock. It is answered before the register is
 *     read, so a world with no wars in it still lets the raiders raid.
 *   · Otherwise: is there a row?
 *
 * An id that names nobody reads as *not* at war, which is the strictest honest
 * answer: a gate handed a stale id refuses rather than permitting a blow
 * against a seat that is not there.
 */
export function atWar(state: GameState, x: number, y: number): boolean {
  if (x === y) return false;
  const first = playerById(state, x);
  const second = playerById(state, y);
  if (first === undefined || second === undefined) return false;
  // An independent town fights only a player who has declared war on it. The
  // wild leaves the towns alone, and they leave each other alone.
  const town = first.independent !== undefined || second.independent !== undefined;
  if (town && first.barbarian && second.barbarian) return false;
  if (!town && (first.barbarian || second.barbarian)) return true;
  return warBetween(state, x, y) !== undefined;
}

/**
 * The live truce between this pair, or `null`.
 *
 * **Live** is the whole of the reading: a row whose `untilTurn` has arrived is
 * already spent and answers `null` here, whether or not the broom has got to it
 * yet. That is why nothing downstream ever compares a turn itself — the
 * comparison lives here, once.
 */
export function truceBetween(state: GameState, x: number, y: number): Truce | null {
  if (x === y) return null;
  const { a, b } = pair(x, y);
  for (const truce of state.truces) {
    if (truce.a !== a || truce.b !== b) continue;
    return state.turn < truce.untilTurn ? truce : null;
  }
  return null;
}

/**
 * Turns of peace this pair still owes each other, or zero when they owe none.
 *
 * The one figure the refusal sentence and the Diplomacy screen both print, so
 * "the peace holds for three more turns" and the countdown beside the seat's
 * name can never disagree.
 */
export function truceTurnsLeft(state: GameState, x: number, y: number): number {
  const truce = truceBetween(state, x, y);
  return truce === null ? 0 : Math.max(0, truce.untilTurn - state.turn);
}

/** Has this seat put a standing peace offer on this war? */
export function hasPeaceOffer(state: GameState, from: number, to: number): boolean {
  const war = warBetween(state, from, to);
  return war?.offers?.includes(from) === true;
}

/**
 * The terms standing on this war, or `null` when the only peace on offer is a
 * white one.
 *
 * The reading both the Diplomacy screen and the settlement ask, so the sentence
 * a player signs and the terms that execute cannot be two different papers.
 */
export function peaceTermsOn(state: GameState, x: number, y: number): PeaceTerms | null {
  return warBetween(state, x, y)?.terms ?? null;
}

// --- the writers ------------------------------------------------------------

/**
 * Opens a war. **Validates nothing** — `declareWarError` is the gate, and it is
 * asked in full before this is called (the reducer's contract).
 *
 * Appended rather than inserted, so `state.wars` is in declaration order for
 * `GameState.camps`' stated reason: an outcome that depends on iteration order
 * must depend on an order the state itself carries. Nothing about a war
 * currently iterates for an outcome, which is precisely the property worth not
 * giving up by accident.
 */
export function openWar(state: GameState, x: number, y: number): WarState {
  const row: WarState = { ...pair(x, y), declaredTurn: state.turn };
  state.wars.push(row);
  return row;
}

/**
 * Closes a war and writes the truce that follows it, returning the truce's own
 * absolute expiry.
 *
 * The two halves are one function because they are one event: there is no way
 * for a war to end in v1 that does not buy the losers and the winners the same
 * ten turns of quiet (`rules.war.truceTurns`), and splitting them would make a
 * peace with no truce something a future caller could write by forgetting a
 * line. A pair that somehow already carries a truce row has it **rewritten**
 * rather than joined by a second, so the register keeps its one-row-per-pair
 * invariant whatever order things happened in.
 */
export function closeWar(state: GameState, x: number, y: number): number {
  const { a, b } = pair(x, y);
  state.wars = state.wars.filter((war) => war.a !== a || war.b !== b);
  const untilTurn = state.turn + RULES.war.truceTurns;
  const existing = state.truces.find((truce) => truce.a === a && truce.b === b);
  if (existing) existing.untilTurn = untilTurn;
  else state.truces.push({ a, b, untilTurn });
  return untilTurn;
}

/**
 * Writes or clears one seat's standing peace offer on a war it is in.
 *
 * Presence is the state, twice over: an empty `offers` list is **deleted**
 * rather than left as `[]`, so a war nobody is suing over is byte-identical to
 * one from before anybody offered, and a war that ends takes every offer on it
 * with it because the offers live on the row (see `WarState.offers`). Sorted on
 * every write, for the reason on the field.
 *
 * Returns true when something actually changed, which is what lets the reducer
 * refuse a second identical offer with a sentence instead of logging a command
 * that does nothing.
 */
export function setPeaceOffer(
  state: GameState,
  from: number,
  to: number,
  standing: boolean,
  /**
   * The paper this seat is putting on the table, from **its own side** —
   * `give` is what it hands over, `take` what it asks for.
   *
   * Absent means *sign whatever is already on the table*, which with nothing
   * there is P1's white peace exactly and is why every peace from before terms
   * existed still reads the same. Present-and-empty is the third thing a player
   * may mean — "I want a white peace, not that" — and it clears the paper.
   */
  offered?: { give: DealTerms; take: DealTerms },
): boolean {
  const war = warBetween(state, from, to);
  if (!war) return false;
  const held = war.offers ?? [];
  const has = held.includes(from);

  if (!standing) {
    if (!has) return false;
    // **Withdrawing a paper voids every signature on it.** The other seat did
    // not sign a white peace, it signed *this* bargain, so leaving its flag
    // standing over a table with nothing on it would turn its acceptance of a
    // tribute into an acceptance of nothing. A plain white-peace offer takes
    // only its own flag, which is the same rule read where there is no paper.
    if (war.terms?.by === from) {
      delete war.terms;
      delete war.offers;
      return true;
    }
    const next = held.filter((id) => id !== from);
    if (next.length === 0) delete war.offers;
    else war.offers = next;
    return true;
  }

  if (offered === undefined) {
    // Signing what is there. Idempotent, so a second identical offer is refused
    // rather than logged — the bargain every verb in this codebase makes.
    if (has) return false;
    war.offers = [...held, from].sort((p, q) => p - q);
    return true;
  }

  const paper: PeaceTerms = {
    by: from,
    ...(war.a === from ? { a: offered.give, b: offered.take } : { a: offered.take, b: offered.give }),
  };
  const blank = termsKey(paper.a) === termsKey({}) && termsKey(paper.b) === termsKey({});
  const standingPaper = war.terms;
  if (blank) {
    // "A white peace, not that." Clears the paper and stands alone on the
    // table, so the other seat has to sign the *new* nothing.
    if (standingPaper === undefined && has) return false;
    delete war.terms;
    war.offers = [from];
    return true;
  }
  if (
    standingPaper !== undefined &&
    standingPaper.by === from &&
    termsKey(standingPaper.a) === termsKey(paper.a) &&
    termsKey(standingPaper.b) === termsKey(paper.b) &&
    has
  ) {
    return false;
  }
  // A new paper — or somebody else's paper answered with one's own, which is a
  // counter-offer. Either way the signatures that were on the old one are void:
  // nobody has signed this.
  // The other seat signs these terms even if the sender edits the draft.
  war.terms = structuredClone(paper);
  war.offers = [from];
  return true;
}

/**
 * **Sends the envoy home**: the seat that was asked clears the *other* seat's
 * standing offer, and the paper it rode in on.
 *
 * `setPeaceOffer`'s mirror across the table rather than a second implementation
 * of it: a withdrawal is a seat taking back its own flag, and this is a seat
 * refusing somebody else's — the same two fields, written from the other side.
 * It is a verb of its own because the reducer needs a gate with its own
 * sentence (`declinePeaceError`) and because "I refuse" and "I take mine back"
 * are two different things a player may want to do about one war.
 *
 * The **paper goes with the flag** when the paper was the asker's, for
 * `setPeaceOffer`'s stated reason: a refused bargain is not a white peace still
 * on the table, it is nothing on the table. A paper this seat wrote itself
 * stays, because refusing their signature is not withdrawing one's own offer.
 *
 * Returns true when something actually changed, so the gate and the writer
 * cannot disagree about what "there is an offer standing" means.
 */
export function refusePeaceOffer(state: GameState, askedId: number, askerId: number): boolean {
  const war = warBetween(state, askedId, askerId);
  if (!war) return false;
  const held = war.offers ?? [];
  if (!held.includes(askerId)) return false;
  if (war.terms?.by === askerId) delete war.terms;
  const next = held.filter((id) => id !== askerId);
  if (next.length === 0) delete war.offers;
  else war.offers = next;
  return true;
}

/**
 * **Writes down a town taken by force in a war** (Dominion batch D6): `by` took
 * the town `cityId` from `from`. Nothing is written when the two are not at
 * war, which is every capture from the wild.
 */
export function recordWarCapture(state: GameState, by: number, from: number, cityId: number): void {
  const war = warBetween(state, by, from);
  if (!war) return;
  (war.taken ??= []).push({ by, cityId });
}

/**
 * **Counts one hex of `of`'s that `by` pillaged in their war** (Dominion batch
 * D6, Danegeld). Nothing is written when the two are not at war.
 */
export function recordWarPillage(state: GameState, by: number, of: number): void {
  const war = warBetween(state, by, of);
  if (!war) return;
  const rows = (war.pillaged ??= []);
  const row = rows.find((entry) => entry.by === by);
  if (row) row.hexes += 1;
  else rows.push({ by, hexes: 1 });
}

/** What one side won in a war, read when the war ends. See `warSpoils`. */
export interface WarSpoils {
  /** The other side's towns this side took by force in the war and still holds. */
  towns: number;
  /** The citizens of those towns, as they stand now. */
  population: number;
  /** The other side's hexes this side pillaged in the war. */
  hexes: number;
}

/**
 * **What `side` won in this war** (Dominion batch D6; the triage's reading
 * 31): the towns it took by force during the war and still holds, their
 * citizens, and the hexes it pillaged. A town taken twice counts once, and a
 * town lost again, razed or handed back at the peace table counts not at all.
 * Read by the peace (`settlePeacePair`, `diplomacy.ts`) after the terms are
 * honoured, and by an empire's destruction (`updateElimination`, `combat.ts`).
 */
export function warSpoils(state: GameState, war: WarState, side: number): WarSpoils {
  const seen: number[] = [];
  let towns = 0;
  let population = 0;
  for (const row of war.taken ?? []) {
    if (row.by !== side || seen.includes(row.cityId)) continue;
    seen.push(row.cityId);
    const city = state.cities.find((town) => town.id === row.cityId);
    if (!city || city.ownerId !== side) continue;
    towns += 1;
    population += city.population;
  }
  const hexes = war.pillaged?.find((row) => row.by === side)?.hexes ?? 0;
  return { towns, population, hexes };
}

/**
 * Sweeps out truces that have run out. A **broom, not a clock**
 * (`pruneTimedEffects`' twin — see the module docblock): every reader already
 * compares an absolute turn, so a spent row is inert and deleting it changes no
 * outcome at all. It exists so a long game's save does not accumulate dead
 * paper.
 */
export function pruneTruces(state: GameState): void {
  state.truces = state.truces.filter((truce) => state.turn < truce.untilTurn);
}

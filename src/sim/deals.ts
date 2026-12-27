/**
 * What two empires have agreed to — the register, its readings, and nothing
 * that *does* anything.
 *
 * `wars.ts`' sibling, and deliberately the same shape twice over: a deal is a
 * **symmetric pair relation** written with the lower player id in `a`, its
 * expiry is an **absolute turn** compared against `state.turn`, and the file
 * that changes it is a layer up (`diplomacy.ts`) where a verb can reach the
 * treasury, the city rules and the trade rules. Nothing here validates
 * anything; every gate is a `…Error` in `diplomacy.ts`.
 *
 * Why this is a leaf
 * ------------------
 * Three of the lowest modules in the simulation read it — the movement
 * evaluator (open borders is a clause beside `atWar` in `closedBordersFor`),
 * the resource readings (`resourceCopies` in `cities.ts`), and the empire ledger
 * (`explainEmpireGold`) — so it may import nothing that imports them. It takes
 * `state.ts`, the resource table and the rule book and stops there, exactly as
 * `wars.ts` does one system over. `state.ts` names the shapes below in a
 * **type-only** import, the documented exception: nothing runs across that
 * arrow.
 *
 * A proposal is not a deal
 * ------------------------
 * They live in two arrays — `state.deals` and `state.dealProposals` — rather
 * than in one array with a flag, and that is the whole reason nothing in this
 * file has to remember to filter. Every row in `deals` is a bargain both seats
 * signed, so a reader that walked the register and forgot a `proposed` check
 * would be a reader that let one empire lend itself another's silk by *asking*
 * for it. There is no such check to forget.
 *
 * Nothing here counts down
 * ------------------------
 * `DealState.untilTurn` is absolute, the discipline `TimedEffect` and
 * `Truce.untilTurn` keep: a deal that has run out is already inert — every
 * reading below asks `dealIsLive` first — and `pruneDeals` is a broom rather
 * than a clock, so deleting nothing would change no outcome.
 */

import { patronLuxuryTown, patronLuxuries } from './independentData';
import { areFriends } from './pacts';
import { RULES } from './rulesData';
import { type ResourceId, resourceDef } from './resourceData';
import { type GameState, playerById } from './state';
import { seatPeople } from './leaderData';
import { bumpEconomy } from './slate';

/**
 * One side's half of a bargain: everything one empire hands the other.
 *
 * Every key is optional and **presence is the state**, so an empire that gives
 * nothing is `{}` and serialises as such. The five shapes are the whole of what
 * v1 trades (`docs/war-diplomacy.md`, section 7), and each one is executed
 * through a seam that already existed rather than through a mechanism of its
 * own — which is what keeps a term a *line* on somebody's ledger instead of a
 * second arithmetic beside it.
 */
export interface DealTerms {
  /** Coin moved **once**, at the moment the bargain is struck. */
  gold?: number;
  /**
   * Coin moved **every turn** for the deal's life — a line in both empires'
   * `explainEmpireGold` ("Tribute to the …", "Tribute from the …").
   */
  goldPerTurn?: number;
  /**
   * Luxuries **lent**, by id: for the deal's life the receiver holds a copy of
   * each and the giver holds one fewer (`resourceCopies` in `cities.ts`).
   *
   * A row names a kind **once**, and one row lends **one copy** — an empire
   * that wants to lend its second amber signs a second bargain. See
   * `lentCopiesAwayBy` for why the count is the whole of the rule. The copy
   * must be the giver's own: a copy lent to it cannot be lent on.
   */
  luxuries?: ResourceId[];
  /**
   * Strategic resources lent, each with a number of copies. For the deal's
   * life the receiver holds `copies` more of the resource and the giver holds
   * `copies` fewer (`resourceCopies` in `cities.ts`). See `CopyLoan` for the
   * shape and the gate that checks it.
   */
  strategics?: CopyLoan[];
  /**
   * This side's borders are open: the other empire's soldiers may cross its
   * territory at peace. Granted per side, so a one-sided right of way is
   * expressible; the *gate* is mutual (both empires must hold the writing
   * ability — `diplomacy.ts`).
   */
  openBorders?: true;
  /**
   * Cities ceded, by id. **Peace deals only** (the ruling, 9b) — an ordinary
   * deal naming a city is refused in plain words.
   */
  cities?: number[];
}

/**
 * One resource on loan in one half of a bargain, and how many copies of it.
 *
 * **Why a count on each row, with each resource named once** (the ruling of
 * 2026-11-23 in `docs/flags.md`, "Strategic resources are traded in a
 * quantity"; the user: "you almost never want just a single copy of a
 * strategic resource"). Each unit that needs a strategic resource holds one
 * copy, so a seat that borrows iron wants several. This shape keeps one row
 * for each resource:
 *
 *   - every reader finds the number in one field, and a reader that asks "is
 *     iron on this paper" asks one row;
 *   - a paper that changes only the number is a different paper (`termsKey`);
 *   - the screen steps one figure on one chip.
 *
 * The other shape we looked at, one id repeated once for each copy, needs no
 * new type, but then every reader must count repeats, and a reader that
 * forgets to count reads four copies as one.
 *
 * `copies` is a whole number from 1 to the giver's free copies
 * (`lendableCopies`). `dealSideError` (`diplomacy.ts`) checks the shape, the
 * number and the supply before any state changes, and refuses a second row
 * for the same resource. A luxury row stays a plain id in `luxuries`, because
 * a luxury row lends one copy; `loanedCopies` reads it as a row of one copy.
 */
export interface CopyLoan {
  id: ResourceId;
  copies: number;
}

/**
 * Every resource this half lends, with its copies: the luxuries at one copy
 * each, then the strategic rows. The gate (`dealSideError`) and the bots read
 * both lists through it, so a luxury and a strategic resource are read the
 * same way. The copy counts (`lentCopiesAwayBy`, `lentCopiesToPlayer`) use
 * the same arithmetic without the list (`addLoanedCopies`).
 */
export function loanedCopies(terms: DealTerms): readonly CopyLoan[] {
  const rows: CopyLoan[] = (terms.luxuries ?? []).map((id) => ({ id, copies: 1 }));
  for (const row of terms.strategics ?? []) rows.push(row);
  return rows;
}

/** The resources this half lends, one entry for each row: `loanedCopies` without the counts. */
export function loanedResources(terms: DealTerms): readonly ResourceId[] {
  // No new list for a half that lends no strategic resource, the common case.
  if (!terms.strategics?.length) return terms.luxuries ?? [];
  const ids: ResourceId[] = [...(terms.luxuries ?? [])];
  for (const row of terms.strategics) ids.push(row.id);
  return ids;
}

/** How many copies of this resource the half lends, or 0 when it lends none. */
export function loanedCopiesOf(terms: DealTerms, id: ResourceId): number {
  const tally: LentCopies = {};
  addLoanedCopies(tally, terms);
  return tally[id] ?? 0;
}

/**
 * Adds what one half lends to a tally: one copy for each luxury row, and a
 * strategic row's own count. `loanedCopies`' arithmetic without building a
 * list, because `lentCopiesAwayBy` runs under every `resourceCopies`.
 */
function addLoanedCopies(tally: LentCopies, terms: DealTerms): void {
  for (const id of terms.luxuries ?? []) tally[id] = (tally[id] ?? 0) + 1;
  for (const row of terms.strategics ?? []) tally[row.id] = (tally[row.id] ?? 0) + row.copies;
}

/** How many entries the two loan lists hold. It reads no entry, so a malformed row cannot throw before the gate. */
function loanRowCount(terms: DealTerms): number {
  return (terms.luxuries ?? []).length + (terms.strategics ?? []).length;
}

/**
 * A struck bargain, as the unordered pair it is.
 *
 * `a < b` always, `WarState`'s key exactly and for its reason: it is what makes
 * "is there a row for this pair" one comparison, and `terms.a` / `terms.b` are
 * keyed by the same two ids so a reading never has to work out whose half is
 * whose. `openDeal` is the only place a row is built and it orders the pair
 * itself.
 *
 * Unlike a war there may be **several** rows for one pair: two empires can hold
 * a tribute struck ten turns ago and a right of way struck this turn, each with
 * its own clock. Rows are appended, so `state.deals` is in signing order — an
 * order the state itself carries, which is what every contention in this
 * codebase resolves by.
 */
export interface DealState {
  id: number;
  a: number;
  b: number;
  /** What each side hands over. Keyed by the row's own `a` and `b`. */
  terms: { a: DealTerms; b: DealTerms };
  /** Absolute turn it runs to. Nothing counts down (see the docblock). */
  untilTurn: number;
}

/**
 * A bargain one empire has put to another and that nobody has signed.
 *
 * Written from the **proposer's** side — `give` is what they are offering,
 * `take` what they are asking — because that is how both the screen's two
 * columns and the sentence a player reads are shaped, and translating once at
 * acceptance is cheaper than translating at every surface. `turn` is kept for
 * the sentence a screen says and for nothing else; no rule reads it.
 */
export interface DealProposal {
  id: number;
  /** Who proposed it. */
  by: number;
  /** Who is being asked. */
  to: number;
  /** What the proposer hands over. */
  give: DealTerms;
  /** What the proposer asks for. */
  take: DealTerms;
  /** `state.turn` when it was made. */
  turn: number;
  /**
   * The absolute turn the offer leaves the table if nobody answers it:
   * `turn + rules.war.offerTurns`. It stands while `state.turn < untilTurn`,
   * the same reading as `DealState.untilTurn`. Nothing counts down. The
   * diplomacy phase takes it off at the end of its last turn
   * (`endLapsedProposals`), so no reader ever meets an offer past its end.
   */
  untilTurn: number;
}

/**
 * Terms riding on a standing peace offer (`WarState.terms`).
 *
 * Peace with terms is **not** two independent flags the way a white peace is:
 * one seat writes the paper and the other signs it, so the row records who
 * wrote it. `a` and `b` are keyed by the war row's own two ids, exactly as
 * `DealState.terms` is, so the settlement never has to work out whose half is
 * whose. See `proposePeaceError` for what a counter-offer does to a signature
 * already on the table.
 */
export interface PeaceTerms {
  /** Who put this paper on the table. */
  by: number;
  a: DealTerms;
  b: DealTerms;
}

/** The pair, ordered — the key every row in the register is written with. */
function pair(x: number, y: number): { a: number; b: number } {
  return x <= y ? { a: x, b: y } : { a: y, b: x };
}

/**
 * A canonical string for one half of a bargain — the one place two sets of
 * terms are compared for sameness.
 *
 * Written field by field in a fixed order rather than through `JSON.stringify`,
 * because the key order of an object built by a command that arrived over a
 * wire is not something this simulation may depend on. Lists are printed in the
 * order they were named, which is deliberate: a proposal offering wine then
 * silk is a different paper from one offering silk then wine only in the sense
 * that re-sending it is a *change*, and refusing an identical re-send is all
 * this is for.
 */
export function termsKey(terms: DealTerms): string {
  return [
    String(terms.gold ?? 0),
    String(terms.goldPerTurn ?? 0),
    // The copies are part of the key, so four iron and three iron are two papers.
    loanedCopies(terms).map((row) => `${row.id}*${row.copies}`).join('+'),
    terms.openBorders === true ? 'open' : '',
    (terms.cities ?? []).join('+'),
  ].join('/');
}

/** Is there anything in this half of a bargain at all? */
export function termsAreEmpty(terms: DealTerms): boolean {
  return (
    (terms.gold ?? 0) === 0 &&
    (terms.goldPerTurn ?? 0) === 0 &&
    loanRowCount(terms) === 0 &&
    terms.openBorders !== true &&
    (terms.cities ?? []).length === 0
  );
}

/**
 * Does this half of a bargain leave anything **standing** once it is struck?
 *
 * The question that decides whether a signature writes a row at all. Coin and
 * cities move once and are then simply history — a treasury that has been paid
 * and a town that has changed hands are facts about the board, not clauses
 * anybody has to keep reading — so a deal made entirely of those opens no row
 * and has nothing to expire. A tribute, a lent seam and a right of way are the
 * three that go on being true, and they are what `untilTurn` is for.
 */
function termsAreOngoing(terms: DealTerms): boolean {
  return (
    (terms.goldPerTurn ?? 0) > 0 ||
    loanRowCount(terms) > 0 ||
    terms.openBorders === true
  );
}

/** True when both halves are instantaneous — see `termsAreOngoing`. */
export function dealIsOngoing(give: DealTerms, take: DealTerms): boolean {
  return termsAreOngoing(give) || termsAreOngoing(take);
}

/**
 * The part of a half that goes on being true — the only part a row keeps.
 *
 * **A deal row is what still stands, not what was agreed.** The lump has been
 * paid and the town has changed hands by the time the row is written, so
 * carrying them would leave a register saying "this empire gives forty coins"
 * about a payment that is already history — a sentence a screen would print
 * every turn for twenty turns, and a figure a later reader could pay twice. The
 * bargain as struck is in the log, which is where a record of what happened
 * belongs.
 */
function ongoingPart(terms: DealTerms): DealTerms {
  const kept: DealTerms = {};
  if ((terms.goldPerTurn ?? 0) > 0) kept.goldPerTurn = terms.goldPerTurn;
  if ((terms.luxuries ?? []).length > 0) kept.luxuries = [...terms.luxuries!];
  // Each row copied, so the register shares no object with the command.
  if (terms.strategics?.length) kept.strategics = terms.strategics.map((row) => ({ id: row.id, copies: row.copies }));
  if (terms.openBorders === true) kept.openBorders = true;
  return kept;
}

/**
 * Is this row still in force?
 *
 * **Live** is the whole of every reading below, `truceBetween`'s discipline
 * exactly: a row whose `untilTurn` has arrived is already spent, whether or not
 * the broom has got to it, so the comparison lives here once and nothing
 * downstream ever compares a turn itself.
 */
function dealIsLive(state: GameState, deal: DealState): boolean {
  return state.turn < deal.untilTurn && !lendsLostLuxury(state, deal);
}

/**
 * **Does this deal lend a patron's luxury that its giver no longer has?**
 * (Jingdezhen's porcelain, `docs/plans/independent-towns-2026-12-23.md`,
 * section 10.) Such a deal has ended. There is one copy of the luxury in the
 * world, and it goes to the next patron, so a deal that ran on would leave two.
 */
function lendsLostLuxury(state: GameState, deal: DealState): boolean {
  return ([deal.a, deal.b] as const).some((giver) =>
    (sideGivenBy(deal, giver).luxuries ?? []).some(
      (id) => patronLuxuryTown(id) !== undefined && !patronLuxuries(state, giver).includes(id),
    ),
  );
}

export function activeDealCount(state: GameState, playerId: number): number {
  return state.deals.filter((deal) => (deal.a === playerId || deal.b === playerId) && dealIsLive(state, deal)).length;
}

/** Every live deal between this pair, in signing order. */
export function dealsBetween(state: GameState, x: number, y: number): DealState[] {
  if (x === y) return [];
  const { a, b } = pair(x, y);
  const list: DealState[] = [];
  for (const deal of state.deals) {
    if (deal.a !== a || deal.b !== b) continue;
    if (!dealIsLive(state, deal)) continue;
    list.push(deal);
  }
  return list;
}

/** Turns this deal still has to run, or zero when it is spent. */
export function dealTurnsLeft(state: GameState, deal: DealState): number {
  return Math.max(0, deal.untilTurn - state.turn);
}

/** What `playerId` hands over under this row; `{}` when they are not party. */
export function sideGivenBy(deal: DealState, playerId: number): DealTerms {
  if (deal.a === playerId) return deal.terms.a;
  if (deal.b === playerId) return deal.terms.b;
  return {};
}

/** What `playerId` receives under this row. `sideGivenBy`'s mirror. */
export function sideTakenBy(deal: DealState, playerId: number): DealTerms {
  if (deal.a === playerId) return deal.terms.b;
  if (deal.b === playerId) return deal.terms.a;
  return {};
}

/** The other empire on this row, or `null` when this seat is not on it. */
export function otherSeatOf(deal: DealState, playerId: number): number | null {
  if (deal.a === playerId) return deal.b;
  if (deal.b === playerId) return deal.a;
  return null;
}

/** The Colleganza can send more copies of a luxury to its current borrower. */
export function lendsLuxuryToAnother(state: GameState, giver: number, receiver: number, luxury: ResourceId): boolean {
  return state.deals.some(deal => dealIsLive(state, deal)
    && otherSeatOf(deal, giver) !== receiver && sideGivenBy(deal, giver).luxuries?.includes(luxury));
}

// --- the three standing readings --------------------------------------------

/**
 * May `moverId`'s soldiers walk through `holderId`'s fields?
 *
 * The **only** reader outside this file is `closedBordersFor` (`pathfind.ts`),
 * where it sits as one clause beside `atWar`: a border is closed to an army at
 * peace unless the empire that holds it has opened it. Asked of the *holder's*
 * half of the bargain, because that is who is granting the passage — a
 * one-sided right of way is a bargain this vocabulary can express, and reading
 * it as mutual here would be reading a term the two seats did not sign.
 *
 * The wild grants and is granted nothing: it has no diplomacy, and a row naming
 * it cannot exist (`proposeDealError` refuses it).
 */
export function bordersOpenTo(state: GameState, holderId: number, moverId: number): boolean {
  if (holderId === moverId) return false;
  if (areFriends(state, holderId, moverId)) return true;
  for (const deal of state.deals) {
    if (!dealIsLive(state, deal)) continue;
    if (deal.a === holderId && deal.b === moverId) {
      if (deal.terms.a.openBorders === true) return true;
    } else if (deal.b === holderId && deal.a === moverId) {
      if (deal.terms.b.openBorders === true) return true;
    }
  }
  return false;
}

/** A tally of lent copies, by kind. Absent is nought, exactly as a bag is. */
export type LentCopies = Partial<Record<ResourceId, number>>;

/**
 * How many copies of each luxury this empire has **lent out** — one per row that
 * names the kind, summed over every live deal.
 *
 * **A deal lends one copy, never the kind** (the user, 2026-09-08: *"i have two
 * copies of amber. I traded one amber to the bot for marble. I should be getting
 * the +4 happiness from having a unique amber and a unique marble"* — flags
 * (tt)). The old reading lent the *kind*, and `openedResource` refused every
 * tile of it to the giver, so an empire with two amber that promised one kept
 * none. That is neither Civ's model nor anything a player would predict from
 * the sentence they signed.
 *
 * So the register counts. A row still names a kind once — `dealSideError`
 * refuses a second mention — and an empire that wants to lend its second amber
 * signs a second bargain, which is one row per promise and a clock each. The
 * subtraction happens once, at empire scale, in `resourceCopies` (`cities.ts`):
 * **the ground is untouched**, because a lent seam is a caravan leaving, not a
 * plantation changing hands. The tile goes on paying its owner the yield printed
 * on its row.
 *
 * A player **may lend their last copy**, and that is the ruling rather than an
 * oversight: the signature simply moves across the table, which is what makes a
 * one-for-one swap of duplicates a *good* bargain and lending your last wine an
 * expensive one. The bot only ever trades duplicates (P3); a human may do the
 * other thing.
 *
 * **Only a copy it owns** (the ruling of 2026-11-17: a borrowed luxury cannot be
 * lent on). A copy lent to this empire can be used and not lent, so every row
 * counted here stands on a copy of the giver's own ground when it is signed
 * (`lendableCopies` in `cities.ts`, asked by `dealSideError`).
 *
 * **A strategic row lends its count** (the ruling of 2026-11-23, "Strategic
 * resources are traded in a quantity"): a row of four iron is four copies
 * here, and a luxury row is one (`loanedCopies`).
 */
export function lentCopiesAwayBy(state: GameState, playerId: number): LentCopies {
  const copies: LentCopies = {};
  for (const deal of state.deals) {
    if (!dealIsLive(state, deal)) continue;
    addLoanedCopies(copies, sideGivenBy(deal, playerId));
  }
  return copies;
}

/**
 * How many copies of each luxury has been lent **to** this empire.
 *
 * `lentCopiesAwayBy`'s mirror, and the half that could never have lived in
 * `openedResource`: the receiver owns no tile carrying the seam, and that rule
 * answers about a *tile*. Since the copies ruling neither half lives there —
 * both sides are arithmetic at empire scale, in `resourceCopies`, which is
 * where a reader now meets the whole of the rule at once.
 *
 * A strategic row counts its copies, as in `lentCopiesAwayBy`. When the deal
 * ends the copies go back with the row: the receiver's units that hold them
 * keep fighting, and `availableCopies` floors at nothing, so the receiver
 * builds no more until it has free copies again. The same is true of one copy
 * and of many.
 */
export function lentCopiesToPlayer(state: GameState, playerId: number): LentCopies {
  const copies: LentCopies = {};
  for (const deal of state.deals) {
    if (!dealIsLive(state, deal)) continue;
    addLoanedCopies(copies, sideTakenBy(deal, playerId));
  }
  return copies;
}

/**
 * **How many luxury copies this empire lends in its live deals**, all kinds
 * together (Commerce batch T5, feature D: `CountKind`'s `copiesLent`, Export
 * Guilds).
 *
 * The sum of `lentCopiesAwayBy`'s figures, walked over the register itself so
 * no keyed collection is iterated: one for each kind each live row names on
 * this empire's side.
 */
export function lentCopyCount(state: GameState, playerId: number): number {
  let total = 0;
  for (const deal of state.deals) {
    if (!dealIsLive(state, deal)) continue;
    total += (sideGivenBy(deal, playerId).luxuries ?? []).length;
  }
  return total;
}

/**
 * **The empires this empire holds at least one live deal with**, each once,
 * in seat order (Commerce batch T5, feature D: `CountKind`'s `dealPartners`,
 * The Treaty Ports).
 *
 * A deal of gold alone leaves no row (`termsAreOngoing`), so it makes no
 * partner, and a war takes every row between the two with it
 * (`cancelDealsBetween`). An array, searched and sorted, because this is an
 * outcome.
 */
export function dealPartnerSeats(state: GameState, playerId: number): number[] {
  const seats: number[] = [];
  for (const deal of state.deals) {
    if (!dealIsLive(state, deal)) continue;
    const other = otherSeatOf(deal, playerId);
    if (other === null || seats.includes(other)) continue;
    seats.push(other);
  }
  return seats.sort((x, y) => x - y);
}

/** One turn's tribute, as a line in somebody's ledger. */
interface TributeLine {
  /** "Tribute to the Alexandrians" · "Tribute from the Alexandrians". */
  source: string;
  /** Signed: a tribute paid is negative, a tribute received positive. */
  gold: number;
}

/**
 * What this empire's treaties cost and pay it every turn, as labelled lines.
 *
 * Folded into `explainEmpireGold` (`empireGold.ts`) rather than into a second
 * ledger — CLAUDE.md's rule for a new recurring cost, kept: there is one list
 * the per-turn figure is the fold of, and a tribute joins it. One line per
 * deal per direction, in signing order, so an empire paying two tributes to the
 * same neighbour reads two lines and can tell which bargain to let lapse.
 *
 * Empires with no name (a hand-edited save) print "an empire", the same fallback
 * every diplomatic sentence in the interface uses.
 */
export function tributeLines(state: GameState, playerId: number): TributeLine[] {
  const lines: TributeLine[] = [];
  for (const deal of state.deals) {
    if (!dealIsLive(state, deal)) continue;
    const other = otherSeatOf(deal, playerId);
    if (other === null) continue;
    // The seat's people ("the Alexandrians"), as the diplomacy screen names a
    // seat after "the" (2026-11-18). It used to be the seat's palette colour.
    const them = seatPeople(state, other);
    const owed = sideGivenBy(deal, playerId).goldPerTurn ?? 0;
    if (owed > 0) lines.push({ source: `Tribute to the ${them}`, gold: -owed });
    const due = sideTakenBy(deal, playerId).goldPerTurn ?? 0;
    if (due > 0) lines.push({ source: `Tribute from the ${them}`, gold: due });
  }
  return lines;
}

// --- the proposals register -------------------------------------------------

/** Every standing proposal this seat made or was made, in log order. */
export function proposalsFor(state: GameState, playerId: number): DealProposal[] {
  const list: DealProposal[] = [];
  for (const row of state.dealProposals) {
    if (row.by === playerId || row.to === playerId) list.push(row);
  }
  return list;
}

/** The proposal with this id, or `undefined`. */
export function proposalById(state: GameState, id: number): DealProposal | undefined {
  for (const row of state.dealProposals) {
    if (row.id === id) return row;
  }
  return undefined;
}

/**
 * How many turns this offer still stands, counting the turn now: 1 on its last
 * turn. Read off the absolute `untilTurn`, so nothing counts down.
 */
export function proposalTurnsLeft(state: GameState, row: DealProposal): number {
  return Math.max(0, row.untilTurn - state.turn);
}

/**
 * Is this turn the offer's last? The diplomacy phase runs before the turn
 * counter advances (`applyEndTurn`), so an offer whose last turn is ending is
 * one that will not stand on the next turn: `state.turn + 1 >= untilTurn`.
 */
function proposalEndsThisTurn(state: GameState, row: DealProposal): boolean {
  return state.turn + 1 >= row.untilTurn;
}

/** An offer that ended because nobody answered it, as the turn reports it. */
export interface OfferEndReport {
  /** The offer as it stood, so a harness can remember it as a refusal. */
  proposal: DealProposal;
}

/**
 * Takes off every offer whose last turn is ending, and reports each, in the
 * register's own order.
 *
 * Run by the diplomacy phase (`settleDiplomacy`, `turn.ts`). An offer that ends
 * this way counts as a refusal: the bots remember it as one through their
 * refusal memory (`pendingDealRefusal`, `src/ai/dealMemory.ts`), the same as a
 * decline. The rule exists because one seat may have only one offer standing
 * with another (`bargainSeatError`), so an offer nobody answers would otherwise
 * stop its writer from offering anything else to that seat again.
 */
export function endLapsedProposals(state: GameState): OfferEndReport[] {
  const ended: OfferEndReport[] = [];
  const kept: DealProposal[] = [];
  for (const row of state.dealProposals) {
    if (proposalEndsThisTurn(state, row)) ended.push({ proposal: row });
    else kept.push(row);
  }
  if (ended.length > 0) state.dealProposals = kept;
  return ended;
}

/**
 * The offers that would end if the turn ended now: `endLapsedProposals`' list,
 * read without changing anything. The bots' refusal memory reads it before the
 * command that ends the turn, because after it the offers are gone.
 */
export function proposalsEndingThisTurn(state: GameState): DealProposal[] {
  return state.dealProposals.filter((row) => proposalEndsThisTurn(state, row));
}

/** Bonus resources have no copies to lend. */
export function isLendableResource(id: ResourceId): boolean {
  return resourceDef(id).kind !== 'bonus';
}

/** Neither seat may be the wild, and neither may be nobody. See the docblock. */
export function seatsMayBargain(state: GameState, x: number, y: number): boolean {
  if (x === y) return false;
  if (playerById(state, x) === undefined || playerById(state, y) === undefined) return false;
  // Not `isBarbarian`: an independent town signs no deals either.
  return playerById(state, x)?.barbarian !== true && playerById(state, y)?.barbarian !== true;
}

// --- the writers ------------------------------------------------------------

/**
 * Writes a struck bargain into the register and returns the row.
 *
 * **Validates nothing** — the gates are `proposeDealError` and `acceptDealError`
 * in `diplomacy.ts`, asked in full before this is called (the reducer's
 * contract). The terms are handed in from the proposer's side and keyed onto
 * the pair here, in the one place that knows which id is `a`.
 *
 * `rules.war.dealTurns` from the turn it is signed, absolute the moment it is
 * written (the ruling, 9b: twenty turns).
 */
export function openDeal(
  state: GameState,
  id: number,
  byId: number,
  toId: number,
  give: DealTerms,
  take: DealTerms,
): DealState {
  const { a, b } = pair(byId, toId);
  // Only what still stands — see `ongoingPart`.
  const mine = ongoingPart(give);
  const theirs = ongoingPart(take);
  const row: DealState = {
    id,
    a,
    b,
    terms: a === byId ? { a: mine, b: theirs } : { a: theirs, b: mine },
    untilTurn: state.turn + RULES.war.dealTurns,
  };
  state.deals.push(row);
  // **A bargain is a holding** (batch M3, `slate.ts`): `controlledHoldings`
  // folds what a deal lent away and what it lent in, so the empire's luxuries
  // are not what they were on the line above.
  bumpEconomy(state);
  return row;
}

/** Why a deal left the register, for the sentence somebody announces it in. */
export interface DealEndReport {
  id: number;
  a: number;
  b: number;
  /** `expired` — its twenty turns ran out; `war` — one of them declared. */
  reason: 'expired' | 'war';
}

/**
 * Drops every deal and every standing proposal between this pair, returning
 * what went.
 *
 * The declaration's own consequence (the ruling, 9b: *"deals auto-cancel on
 * declaration"*), and it takes the proposals with it for the same reason a war
 * takes the peace offers on it: a paper nobody can sign is not a paper. Called
 * from `declareWarAt`, in one breath with the row, so a consequence a caller
 * had to remember is a consequence nobody forgets.
 */
export function cancelDealsBetween(state: GameState, x: number, y: number): DealEndReport[] {
  const { a, b } = pair(x, y);
  const ended: DealEndReport[] = [];
  const kept: DealState[] = [];
  for (const deal of state.deals) {
    if (deal.a === a && deal.b === b) {
      if (dealIsLive(state, deal)) ended.push({ id: deal.id, a, b, reason: 'war' });
      continue;
    }
    kept.push(deal);
  }
  state.deals = kept;
  // The lent seams go home with the rows — `openDeal`'s line, said the other
  // way round (batch M3, `slate.ts`).
  bumpEconomy(state);
  state.dealProposals = state.dealProposals.filter(
    (row) => !((row.by === a && row.to === b) || (row.by === b && row.to === a)),
  );
  return ended;
}

/**
 * Sweeps out the deals that have run out, reporting each.
 *
 * A **broom, not a clock** (`pruneTruces`' twin): every reading above already
 * compares an absolute turn, so a spent row is inert and deleting it changes no
 * outcome. It reports because an empire whose silk has just gone home is
 * entitled to be told — the sweep is the only moment anything can say so, since
 * a moment later there is simply no row.
 */
export function pruneDeals(state: GameState): DealEndReport[] {
  const ended: DealEndReport[] = [];
  const kept: DealState[] = [];
  for (const deal of state.deals) {
    if (dealIsLive(state, deal)) {
      kept.push(deal);
      continue;
    }
    ended.push({ id: deal.id, a: deal.a, b: deal.b, reason: 'expired' });
  }
  state.deals = kept;
  // The broom is a write like any other: a lapsed bargain is a luxury back in
  // somebody's hands (batch M3, `slate.ts`).
  bumpEconomy(state);
  return ended;
}

/**
 * Foreign courts: every empire you have met, where you stand with each, and
 * the deals between you.
 *
 * The layout is the approved second pass of 2026-11-26 (`docs/flags.md`,
 * "Foreign courts and Caravans: the user's comments on the second pass"; the
 * mock-up is `~/code/webciv-review/screen-flair/courts-caravans-second-pass.html`).
 * The sheet takes the whole window as the dark table, built on `modalShell.ts`.
 * Left to right:
 *
 * - **your side**: your portrait, then your goods on a shelf, each kind under
 *   its own heading (Gold, Other terms, Luxuries, Strategic resources, and
 *   Towns last, in a peace only). The shelf scrolls by itself;
 * - **the table**: a ribbon that names the state, and the paper between you;
 * - **the leader's side**: the leader's portrait and goods, as yours, and
 *   Declare war, a large plain button at the foot;
 * - **the list of courts** at the right edge, each shown by its empire's
 *   banner, a court with an offer waiting first.
 *
 * The table has three states, and each has its own ground (`tableView`):
 *
 * - **their offer** has the purple ribbon on its own ground, two large
 *   portraits and no shelves. You answer it before you can propose: Accept
 *   and Deny are the two largest controls (keys A and D), and "Change the
 *   terms" denies it and copies its terms to your own paper;
 * - **your proposal** is on blue, with both shelves. A press or a drag puts a
 *   good on the paper; steppers set the copies and the gold. Propose is key P;
 * - **a war** is on red, with the peace terms and the towns.
 *
 * A result shows on the paper, where the player is looking (the ruling of
 * 2026-11-25): one stamped word (Agreed, Denied, Refused), the paper's ground,
 * the goods listed as received under each portrait, and one plain line. The
 * leader's words are on the paper once and nowhere else. "Deals in force" in
 * the head lists the accepted deals only, and one large button goes back.
 *
 * Only empires you have met
 * -------------------------
 * You can choose a court once you have seen its land, its town or its pieces,
 * or signed something with it (`hasMetSeat` in `src/sim/diplomacy.ts`). It is a
 * **UI gate**, as `localPlayerId` is: the reducer refuses nothing on met-ness.
 *
 * Nothing here is a new rule
 * --------------------------
 * Every sentence comes out of the simulation. `declareWarError` greys Declare
 * war with the reducer's own words, `dealSideError` greys a good the reducer
 * would refuse, and `answerDealError` greys Accept. Every write is a command
 * handed out through `options`; this file never touches the state. Declaring
 * war goes through the game's own confirm card (`askConfirm`, `declareConfirm`).
 *
 * The pure half of this file is everything above `createDiplomacyScreen`: this
 * suite has no jsdom, and what a panel can be quietly wrong about (which side
 * may offer what, which state the table is in, what a sentence says) has to
 * be a function a test can call.
 */

import { pactBetween, pactProposal } from '../sim/pacts';
import { pactStatus, pactAskWords } from './pactCard';
import { metTowns } from './townSheet';
import { type CourtRelations, type RelationTie, courtRelations } from './courtRelations';
import { leaderBannerInk } from '../art/leaderBanners';
import type { GameState } from '../sim/state';
import { playerById } from '../sim/state';
import { seatName, seatPeople } from '../sim/leaderData';
import {
  answerDealError,
  bargainSeatError,
  dealSideError,
  declareWarError,
  declinePeaceError,
  diplomaticSeats,
  hasMetSeat,
  openBordersError,
  proposePeaceError,
  withdrawDealError,
  withdrawPeaceError,
} from '../sim/diplomacy';
import { hasPeaceOffer, peaceTermsOn, truceTurnsLeft, warBetween } from '../sim/wars';
import {
  type DealTerms,
  dealIsOngoing,
  dealTurnsLeft,
  dealsBetween,
  otherSeatOf,
  sideGivenBy,
  sideTakenBy,
  termsAreEmpty,
} from '../sim/deals';
import {
  lendableCopies,
  availableCopies,
  capitalCityOf,
  controlledHoldings,
  resourceCopies,
} from '../sim/cities';
import { lentCopiesToPlayer, loanedCopiesOf, loanedResources } from '../sim/deals';
import { type ResourceId, resourceDef, resourceIsVisibleTo } from '../sim/resourceData';
import { techDef } from '../sim/techData';
import { RULES } from '../sim/rulesData';
import { stripRefs } from '../sim/statecraft';
import { figure } from './figures';
import type { ConfirmRequest } from './confirmCard';
import { element } from './dom';
import { leaderFaces, leaderPortraitNode } from './leaderSelect';
import { leaderPortraitFace, leaderPortraitUrl } from './leaderPortraits';
import { createModalShell } from './modalShell';
import { heraldryFor, heraldryMarkDataUri } from '../art/heraldryMarks';
import { seatInks } from '../art/seatInks';
import { orderFaceMarkUri } from '../art/orderFaceMarks';
import { yieldMarkDataUri } from '../art/yieldMarks';
import { diplomacyMarkDataUri } from '../art/dockMarks';
import { type CourtMarkId, COURT_MARKS, courtMarkDataUri } from '../art/courtMarks';
import { resourceMarkNode } from './resourceMark';
import './plateRibbon.css';
import './diplomacyScreen.css';

// --- the row model ----------------------------------------------------------

/** Where two empires stand. Exactly one of three, and they are exclusive. */
type RelationKind = 'peace' | 'war' | 'truce';

/**
 * One empire's row, as the sheet reads it.
 *
 * Everything a row draws is here and nothing is recomputed in the DOM half —
 * the split this file's docblock states. `declareError` and `peaceError` are
 * the reducer's own sentences, `null` when the verb is legal, which is what
 * makes "greyed with a reason" and "offered" one decision rather than two.
 */
interface DiplomacyRow {
  playerId: number;
  /** Who sits there: the figure, or the ink's name for a seat under nobody. */
  name: string;
  /**
   * What their country is called — the word the sentences below put after
   * "the". Two fields rather than one because a card names a person and a
   * sentence names a nation (`seatName` / `seatPeople`, `docs/flags.md` (ppppp)).
   */
  people: string;
  /** The seat's ink, for the swatch. Never interpreted — see `heraldryFor`. */
  color: string;
  relation: RelationKind;
  /** "friends" or "ally" for a court this seat has a friendship with, and `null` otherwise. */
  pact: 'friends' | 'ally' | null;
  /** "At peace", "At war since turn 41" or "Truce, 7 turns left". */
  status: string;
  /** Turn the war opened, for a war row; `null` otherwise. */
  since: number | null;
  /** Turns of truce left, for a truce row; zero otherwise. */
  truceLeft: number;
  /** This seat has a standing white-peace offer out to them. */
  weOffered: boolean;
  /** They have one standing to us — the half a player most needs to see. */
  theyOffered: boolean;
  /** Why Declare War is refused, or `null` when it is offered. */
  declareError: string | null;
  /** Why the peace offer (or its withdrawal) is refused, or `null`. */
  peaceError: string | null;
  /** Bargains running with them right now — the roster's own clock. */
  bargains: number;
  /** Papers standing on the table between you, written by either hand. */
  papers: number;
  /**
   * Offers from them waiting for this seat's answer: their bargains put to
   * you, and their standing peace (batch SS6). The envelope on the rail.
   */
  waiting: number;
  /**
   * You have met them: seen their land, their town or their pieces, or signed
   * something with them (`hasMetSeat`, `src/sim/diplomacy.ts`).
   *
   * On the row rather than a filter of its own, so the sheet's register
   * (`metDiplomacyRows`) is one reading of this list and not a second rule.
   */
  met: boolean;
}

/**
 * Every empire this seat may have a relation with, in seat order.
 *
 * `diplomaticSeats` is the register of who is at the table (`diplomacy.ts`) —
 * the wild and the fallen are not — so this file has no roster filter of its
 * own, which is `realPlayers`' rule read from the interface's side.
 *
 * The status sentence is built here and only here, so the row, the toast and
 * any future chronicle line cannot drift about what "at war since" means.
 */
export function diplomacyRows(state: GameState, seat: number): DiplomacyRow[] {
  const rows: DiplomacyRow[] = [];
  for (const id of diplomaticSeats(state, seat)) {
    const player = playerById(state, id);
    if (!player) continue;
    const war = warBetween(state, seat, id);
    const truceLeft = truceTurnsLeft(state, seat, id);
    const pact = pactBetween(state, seat, id);
    const relation: RelationKind = war ? 'war' : truceLeft > 0 ? 'truce' : 'peace';
    rows.push({
      playerId: id,
      name: seatName(state, id),
      people: seatPeople(state, id),
      color: player.color,
      relation,
      pact: pact === undefined ? null : pact.alliance === undefined ? 'friends' : 'ally',
      status: pactStatus(state, seat, id) ?? relationSentence(relation, war?.declaredTurn ?? null, truceLeft),
      since: war?.declaredTurn ?? null,
      truceLeft,
      weOffered: hasPeaceOffer(state, seat, id),
      theyOffered: hasPeaceOffer(state, id, seat),
      declareError: declareWarError(state, seat, id),
      peaceError: hasPeaceOffer(state, seat, id)
        ? withdrawPeaceError(state, seat, id)
        : proposePeaceError(state, seat, id),
      bargains: dealsBetween(state, seat, id).length,
      papers: state.dealProposals.filter(
        (paper) =>
          (paper.by === seat && paper.to === id) || (paper.by === id && paper.to === seat),
      ).length,
      waiting:
        state.dealProposals.filter((paper) => paper.by === id && paper.to === seat).length +
        (hasPeaceOffer(state, id, seat) && !hasPeaceOffer(state, seat, id) ? 1 : 0),
      met: hasMetSeat(state, seat, id),
    });
  }
  return rows;
}

/**
 * The courts the sheet lets a player choose: every empire this seat has met.
 * The strip of courts (`courtStrip`) shows the others too, as blank marks
 * that say nothing about who they are; this list and the strip's chosen
 * courts are the same rows.
 *
 * The user's ruling, 2026-09-03 — an empire you have never seen is not on the
 * screen. One line rather than a filter written into the DOM half, because it is
 * exactly the kind of decision a panel can be quietly wrong about (this file's
 * docblock), and `diplomacyRows` stays the whole world so a test, a chronicle or
 * a spectator's feed can still read a relation nobody has met.
 *
 * A **UI gate and only that**, the way `localPlayerId` is: the reducer refuses
 * nothing on met-ness (`declareWarError`), and a bot may know what a human has
 * not scouted.
 */
export function metDiplomacyRows(state: GameState, seat: number): DiplomacyRow[] {
  return diplomacyRows(state, seat).filter((row) => row.met);
}

/**
 * The second line on a roster card: the one thing about this relation a player
 * must not have to open the row to find out.
 *
 * In the order a player would want to be told, and never more than one: their
 * standing peace offer first (it is the button that ends a war), then a paper
 * waiting for an answer, then a bargain quietly running. No figures — the counts
 * are drawn as their own marks beside the name (hard rule 7).
 */
export function rosterNote(row: DiplomacyRow): string | null {
  if (row.relation === 'war' && row.theyOffered && !row.weOffered) {
    return 'They have offered peace.';
  }
  if (row.papers > 0) return 'A paper waits on the table.';
  if (row.bargains > 0) return 'A bargain is running.';
  return null;
}

/**
 * "At peace", "At war since turn 41" or "Truce, 7 turns left".
 *
 * One function so the row and the button's tooltip say the same thing, and the
 * turn is printed as a *figure* (tabular mono) because every number on every
 * surface in this game is (the specimen's rule).
 */
export function relationSentence(
  relation: RelationKind,
  since: number | null,
  truceLeft: number,
): string {
  if (relation === 'war') {
    return since === null ? 'At war' : `At war since turn ${figure(since)}`;
  }
  if (relation === 'truce') {
    return truceLeft === 1 ? 'Truce, one turn left' : `Truce, ${figure(truceLeft)} turns left`;
  }
  return 'At peace';
}

/**
 * What the peace button says on a row.
 *
 * Four faces, and the fourth is the one that matters: when *they* have offered
 * and you have not, the button is the thing that ends the war. It says so.
 */
export function peaceButtonLabel(row: DiplomacyRow): string {
  if (row.relation !== 'war') return 'Offer peace';
  if (row.weOffered) return 'Withdraw offer';
  return row.theyOffered ? 'Accept peace' : 'Offer peace';
}

// --- the deal panel's model -------------------------------------------------

/**
 * One thing a side may put on the table, as the panel offers it.
 *
 * A row is drawn **whether or not it is offerable** and carries its own reason
 * when it is not — this interface's rule everywhere a gate exists, and the one
 * that makes a deal panel teachable: a player who cannot see that open borders
 * exist until both empires can write will never find out that they do.
 */
interface DealChoice {
  /** The resource's own id, for a luxury or strategic row; absent on the others. */
  id?: ResourceId;
  /** The town's own id, for a city row; absent on the others. */
  cityId?: number;
  copies?: number;
  /**
   * Copies of this luxury that could actually be promised: `lendableCopies`,
   * the copies this empire owns and has not lent, never more than it could
   * spend (ruling 4, "only trade away available copies", and the ruling "A
   * borrowed luxury cannot be lent on"). A borrowed copy counts in `copies`
   * and never here.
   *
   * Beside `copies` rather than instead of it, because the two answer different
   * questions and a player at the table asks both: *how much of this do I have*
   * and *how much of it can I move*. Absent on the rows that are not a resource.
   */
  spare?: number;
  population?: number;
  /** "Silk", "Open borders", "Uruk". */
  label: string;
  /** "spare" on a duplicate luxury, "seat of government" on a refused town. */
  note: string | null;
  /** Why this cannot be put on the table, or `null` when it can. */
  error: string | null;
  /**
   * A strategic row whose giver holds **only borrowed copies**. The user's
   * ruling "A borrowed luxury cannot be lent on" (`docs/flags.md`) covers
   * strategic resources too, so the reducer refuses it, the row carries
   * `dealSideError`'s sentence in `error`, and this says where the copy came
   * from. A luxury held only on loan is not on the table at all
   * (`luxuryRowShow`, 2026-11-27).
   */
  borrowed?: LoanNote;
  /** The turns left on the giver's soonest borrowed copy, beside `borrowed`. */
  borrowedTurns?: number;
  /**
   * A strategic row the receiver cannot use yet, because it has not researched
   * the resource's reveal technology: "They cannot use iron until they learn
   * Bronze Panoply". The reducer takes the loan (the ruling: "The borrower can
   * use it after researching its reveal technology"), so this is a note in the
   * chip's hover and never a refusal. Absent on every other row.
   */
  unusable?: string;
  /**
   * A strategic row's copies free to build with (`availableCopies`). A token
   * with one free copy says so on hover: units already built keep fighting,
   * but no new unit that needs it can be raised while the loan runs. Absent on
   * every other row.
   */
  free?: number;
  /**
   * A town row its giver took from the other side in this war (`WarState.taken`).
   * The towns list puts these first, under their own heading, because a peace
   * is most often about them. Absent on every other row.
   */
  taken?: true;
}

/** What one column of the panel offers — one empire's side of the bargain. */
interface DealSideModel {
  playerId: number;
  name: string;
  /** Coin in the treasury: the ceiling on a lump, and printed as one. */
  gold: number;
  /**
   * Every luxury this empire may put on this table, in the resource table's own
   * order. Since batch SS4 a luxury the other side has its own copy of is left
   * off, and since 2026-11-27 a luxury either side holds only on loan
   * (`luxuryRowShow`).
   */
  luxuries: DealChoice[];
  /**
   * The luxuries this empire holds that the table leaves off, because the
   * other side has its own copy (`luxuryRowShow`, batch SS4). The tray says
   * so in one line: "Not shown: Gold and Honey. You both own them."
   */
  hidden: string[];
  /**
   * What this empire holds of luxuries, whatever the table shows: kinds, and
   * copies (`resourceCopies`, lent copies counted as the copies ruling counts
   * them). The column's head and the list's foot print it.
   */
  stock: { kinds: number; copies: number };
  /**
   * Every strategic resource this empire holds that the seat whose screen this
   * is can name, in the resource table's order (`strategicChoices`). A row with
   * no free copy carries the reducer's sentence in `error`.
   */
  strategics: DealChoice[];
  /** The right of way, with the technology named when it is refused. */
  openBorders: DealChoice;
  /** Towns that may be ceded. Empty unless a peace is being written. */
  cities: DealChoice[];
}

/** A standing paper, as both seats' screens draw it. */
interface DealProposalRow {
  id: number;
  /** True when this seat wrote it — the Withdraw face rather than Accept. */
  mine: boolean;
  /** "You offer the Alexandrians", "The Alexandrians offer you". */
  heading: string;
  /** What the proposer hands over, one plain line each. */
  give: string[];
  /** What the proposer asks for. */
  take: string[];
  /** Why Accept is refused, or `null`. Always `null` on your own paper. */
  acceptError: string | null;
  /** Why Withdraw is refused, or `null`. Only asked of your own paper. */
  withdrawError: string | null;
}

/** A live bargain and what is left of it. */
interface ActiveDealRow {
  id: number;
  /** The other empire's name. */
  name: string;
  /** What this seat hands over under it. */
  give: string[];
  /** What this seat receives. */
  take: string[];
  /** Turns still to run. Absolute expiry — nothing counts down (`deals.ts`). */
  turnsLeft: number;
}

/** Everything the Deal panel draws for one empire's row. */
interface DealPanelModel {
  /** True when this row is a war, so the paper is a peace paper. */
  peace: boolean;
  yours: DealSideModel;
  theirs: DealSideModel;
  proposals: DealProposalRow[];
  active: ActiveDealRow[];
  /**
   * The terms standing on this **war**, when somebody has written any.
   *
   * A peace paper does not live in the proposals register — it rides on the war
   * row (`WarState.terms`), because a peace is agreed by two signatures rather
   * than by an acceptance — so it is drawn from here rather than from
   * `proposals`, and it is the thing the row's own "Accept peace" button would
   * be signing. A player pressing that button without being shown this would be
   * signing a paper they cannot read.
   */
  peacePaper: {
    /** True when this seat wrote it. */
    mine: boolean;
    /** "You offer the Bors" · "The Bors offer you". */
    heading: string;
    /** What this seat hands over under it. */
    give: string[];
    /** What this seat receives. */
    take: string[];
    /**
     * Why their envoy cannot be sent home, or `null` when he can
     * (`declinePeaceError`). Always a sentence about *their* offer: your own
     * paper is taken back with the peace button's Withdraw face instead.
     */
    declineError: string | null;
  } | null;
  /** Why nothing may be proposed at all right now, or `null`. */
  blocked: string | null;
}

/**
 * The whole Deal panel for one row, out of the simulation's own gates.
 *
 * The pure half's largest function, and it exists for this file's stated
 * reason: what a panel can be *quietly* wrong about is which side may offer
 * what, and every one of those decisions is a sentence somebody already wrote
 * in `diplomacy.ts`. `openBordersError` greys the right of way and names the
 * technology; `dealSideError` — asked here one term at a time, through a probe
 * proposal — greys a luxury an empire has already lent away; `answerDealError`
 * greys Accept. Nothing on this panel is a rule of its own.
 *
 * **Towns appear only on a war row**, because a city changes hands in a peace
 * deal and nowhere else (the ruling, 9b). A seat of government never appears at
 * all, on either side, which is the same clause said where a player can see it.
 */
export function dealPanel(state: GameState, seat: number, targetId: number): DealPanelModel {
  const war = warBetween(state, seat, targetId) !== undefined;
  const yours = dealSide(state, seat, targetId, war, seat);
  const theirs = dealSide(state, targetId, seat, war, seat);
  const proposals: DealProposalRow[] = [];
  for (const row of state.dealProposals) {
    const mine = row.by === seat && row.to === targetId;
    const theirsToUs = row.by === targetId && row.to === seat;
    if (!mine && !theirsToUs) continue;
    const byName = seatPeople(state, row.by);
    const toName = seatPeople(state, row.to);
    proposals.push({
      id: row.id,
      mine,
      heading: mine ? `You offer the ${toName}` : `The ${byName} offer you`,
      give: termLines(state, row.give),
      take: termLines(state, row.take),
      acceptError: mine ? null : answerDealError(state, seat, row.id, true),
      withdrawError: mine ? withdrawDealError(state, seat, row.id) : null,
    });
  }
  const active: ActiveDealRow[] = [];
  for (const deal of dealsBetween(state, seat, targetId)) {
    const other = otherSeatOf(deal, seat);
    active.push({
      id: deal.id,
      name: seatName(state, other ?? targetId),
      give: termLines(state, sideGivenBy(deal, seat)),
      take: termLines(state, sideTakenBy(deal, seat)),
      turnsLeft: dealTurnsLeft(state, deal),
    });
  }
  const standing = peaceTermsOn(state, seat, targetId);
  const them = seatPeople(state, targetId);
  return {
    peace: war,
    yours,
    theirs,
    proposals,
    active,
    peacePaper:
      standing === null
        ? null
        : {
            mine: standing.by === seat,
            heading: standing.by === seat ? `You offer the ${them}` : `The ${them} offer you`,
            give: termLines(state, sideOfPeace(standing, seat, targetId)),
            take: termLines(state, sideOfPeace(standing, targetId, seat)),
            declineError: declinePeaceError(state, seat, targetId),
          },
    // The one sentence the panel says about itself: whether these two may
    // bargain at all. `bargainSeatError` is the seat half of the reducer's own
    // gate and nothing else — a note about the half-written paper below ("there
    // is nothing on the table") belongs on the button, not on the panel.
    blocked: war ? null : bargainSeatError(state, seat, targetId),
  };
}

/**
 * Which half of a peace paper belongs to a seat.
 *
 * `PeaceTerms` is keyed by the **war row's** own two ids, not by proposer and
 * answerer, so the reading is "which of the pair am I" and the low id is `a`.
 * One function so the panel and any later chronicle line agree about whose
 * promise is whose.
 */
export function sideOfPeace(
  terms: { a: DealTerms; b: DealTerms },
  seat: number,
  other: number,
): DealTerms {
  return seat < other ? terms.a : terms.b;
}

/**
 * One loan of one resource to one empire: who lent it, and the turns its deal
 * has left (`dealTurnsLeft`, an absolute expiry read against the turn).
 */
export interface ResourceLoan {
  lenderId: number;
  turnsLeft: number;
}

/**
 * One empire's hold on one luxury or strategic resource, split the way the
 * lending rules need it: the copies that are its **own**, and the loans that
 * make up the rest.
 *
 * Read off the simulation's two figures and nothing else. `resourceCopies` is
 * the net count (own ground, less what was lent away, plus what was lent in,
 * the reveal gate applied); `lentCopiesToPlayer` is the lent-in half of it. So
 * an empire's own copies are the one less the other. An empire that cannot
 * name the resource holds none of it, own or lent, which is the reveal gate's
 * answer, so its loans are not listed either.
 *
 * A loan is found on a deal by `loanedResources`, the sim's one reading of
 * both lists, so the same walk answers for a luxury and a strategic resource.
 */
export interface ResourceHold {
  own: number;
  loans: ResourceLoan[];
}

export function resourceHold(state: GameState, playerId: number, id: ResourceId): ResourceHold {
  const total = resourceCopies(state, playerId, id);
  if (total <= 0) return { own: 0, loans: [] };
  const lentIn = lentCopiesToPlayer(state, playerId)[id] ?? 0;
  const loans: ResourceLoan[] = [];
  // The register in its own order: an outcome is never read off a keyed walk.
  for (const deal of state.deals) {
    const turnsLeft = dealTurnsLeft(state, deal);
    if (turnsLeft <= 0) continue;
    if (!loanedResources(sideTakenBy(deal, playerId)).includes(id)) continue;
    const lenderId = otherSeatOf(deal, playerId);
    if (lenderId === null) continue;
    loans.push({ lenderId, turnsLeft });
  }
  return { own: Math.max(0, total - lentIn), loans };
}

/**
 * Whether a luxury row is on the table, by both sides' hold on it (batch SS4;
 * the user, 2026-11-16, and again on 2026-11-27, `docs/flags.md` part K:
 * "Luxuries on loan should just not show on the trade screen"):
 *
 * - **hidden** when the receiver has a copy of its own. The giver holds the
 *   luxury too (it is on the giver's list), so both have it and a copy across
 *   the table would add nothing. The tray names these (`hiddenLuxuriesLine`);
 * - **onLoan** when either side holds it only on loan from a deal. The row is
 *   left off and not named. If the giver's only copy is borrowed, the reducer
 *   refuses to lend it on (`dealSideError`, the ruling "A borrowed luxury
 *   cannot be lent on"). If the receiver's copy is borrowed, the receiver
 *   already has its use. Before 2026-11-27 the first was a refused row and
 *   the second a greyed one;
 * - **open** when the giver owns a copy and the receiver holds none at all.
 */
export type LuxuryRowShow = 'hidden' | 'onLoan' | 'open';

export function luxuryRowShow(giver: ResourceHold, receiver: ResourceHold): LuxuryRowShow {
  if (receiver.own > 0) return 'hidden';
  if (receiver.loans.length > 0) return 'onLoan';
  if (giver.own === 0 && giver.loans.length > 0) return 'onLoan';
  return 'open';
}

/**
 * A row's loan line, as the table prints it: the words, then each loan's turns
 * as a figure. "Your copy is on loan from the Tang" over "4 turns left".
 */
export interface LoanNote {
  /** "Your copy is on loan", "Their copy is on loan". */
  head: string;
  /** One part a loan: "from you", "from them", "from the Tang". */
  parts: { from: string; turns: string }[];
}

/**
 * The words of a giver's borrowed copy, from the seat's side of the table.
 * Only a strategic row carries one: a luxury held only on loan is left off
 * the table (`luxuryRowShow`, 2026-11-27).
 *
 * `holderId` is the empire holding the borrowed copy; `otherId` is the other
 * empire at this table. A lender is "you" when it is the seat, "them" when it
 * is the other empire at the table, and the people's name otherwise.
 */
export function loanNote(
  state: GameState,
  seat: number,
  otherId: number,
  holderId: number,
  loans: readonly ResourceLoan[],
): LoanNote {
  const head = holderId === seat ? 'Your copy is on loan' : 'Their copy is on loan';
  const lender = (id: number): string => {
    if (id === seat) return 'from you';
    if (id === otherId) return 'from them';
    return `from the ${seatPeople(state, id)}`;
  };
  return {
    head,
    parts: loans.map((loan) => ({
      from: lender(loan.lenderId),
      turns: loan.turnsLeft === 1 ? '1 turn left' : `${figure(loan.turnsLeft)} turns left`,
    })),
  };
}

/** One column of the panel. See `dealPanel`. `seat` is whose screen it is. */
function dealSide(
  state: GameState,
  giverId: number,
  receiverId: number,
  war: boolean,
  seat: number,
): DealSideModel {
  const giver = playerById(state, giverId);
  const luxuries: DealChoice[] = [];
  const hidden: string[] = [];
  const holdings = controlledHoldings(state, giverId, 'luxury');
  const stock = {
    kinds: holdings.length,
    copies: holdings.reduce((sum, holding) => sum + resourceCopies(state, giverId, holding.id), 0),
  };
  for (const holding of holdings) {
    // The luxury rule (batch SS4, and part K of 2026-11-27): both sides' holds
    // decide whether the row is drawn at all. A row both own is named in the
    // tray; a row either side holds only on loan is left off without a word.
    const show = luxuryRowShow(resourceHold(state, giverId, holding.id), resourceHold(state, receiverId, holding.id));
    if (show === 'hidden') {
      hidden.push(resourceDef(holding.id).name);
      continue;
    }
    if (show === 'onLoan') continue;
    const copies = resourceCopies(state, giverId, holding.id);
    // **What may actually be promised** (batch R1, ruling 4 — "only trade away
    // available copies"). A copy a unit of this empire is standing on is spoken
    // for, and `dealSideError` refuses it, so the row has to say so rather than
    // offer a bargain the reducer will throw out.
    //
    // No shipped luxury is spent by a unit today (ivory became strategic in
    // batch R3), so for a luxury this subtraction is nought. It stays because
    // the rule is the reducer's, not this list's. Strategic resources, which
    // units do spend, have their own group (`strategicChoices`) on the same
    // gate.
    // The reducer's own sentence for this one term, asked through a probe side
    // (`dealSideError`): the Forbidden Silks' ban (batch DT7) and a copy that is
    // already spoken for are its words, so the row greys before a player writes
    // a paper the reducer would throw out. A copy that is only borrowed never
    // reaches here (`luxuryRowShow`).
    //
    // What can be given is `lendableCopies`, the reading the gate asks, and not
    // `availableCopies`: an empire with its own silk and a borrowed silk can use
    // two and lend one (the ruling "A borrowed luxury cannot be lent on").
    const error = dealSideError(state, giverId, receiverId, { luxuries: [holding.id] }, war);
    const spare = error !== null ? 0 : lendableCopies(state, giverId, holding.id);
    luxuries.push({
      id: holding.id,
      label: resourceDef(holding.id).name,
      copies,
      spare,
      // A **spare** is what the panel marks, not what it enforces: an empire
      // may lend its last copy and simply hand the contentment across, which is
      // the ruling. The mark is there so a player can see which lending costs
      // them nothing: a copy can be given, and one is still held after it.
      // `copies` is `resourceCopies`, which has already taken off everything
      // promised elsewhere and counts a borrowed copy, so one own silk and one
      // borrowed silk is a spare (the borrowed one stays).
      note: spare >= 1 && copies > 1 ? 'spare' : null,
      // A kind with no **net** copy left is not in `controlledHoldings` at all,
      // so the list still does most of the gating. What it cannot see since
      // batch R1 is a copy this empire's own army has spoken for, and that is
      // what this greys; the row prints both figures beside it (batch R4), so a
      // player reads why before the refusal rather than after it.
      error,
    });
  }
  const cities: DealChoice[] = [];
  if (war) {
    const capital = capitalCityOf(state, giverId);
    // The towns the giver took from the other side in this war, from the war
    // row's own record (`WarState.taken`).
    const taken = warBetween(state, giverId, receiverId)?.taken ?? [];
    for (const city of state.cities) {
      if (city.ownerId !== giverId) continue;
      cities.push({
        cityId: city.id,
        label: city.name,
        population: city.population,
        note: capital?.id === city.id ? 'seat of government' : null,
        error:
          capital?.id === city.id
            ? `${city.name} is a seat of government and cannot be given`
            : null,
        ...(taken.some((row) => row.by === giverId && row.cityId === city.id) ? { taken: true as const } : {}),
      });
    }
  }
  return {
    playerId: giverId,
    name: seatName(state, giverId),
    gold: giver?.gold ?? 0,
    luxuries,
    hidden,
    stock,
    strategics: strategicChoices(state, giverId, receiverId, war, seat),
    openBorders: {
      label: 'Open borders',
      note: null,
      error: openBordersError(state, giverId, receiverId),
    },
    cities,
  };
}

/**
 * The strategic resources one side may lend, as chips (the ruling: "A deal can
 * lend a free copy of a strategic resource. The borrower can use it after
 * researching its reveal technology. Units already in play keep fighting when
 * the loan ends.", `docs/flags.md`).
 *
 * - **Which rows.** Every strategic resource the giver holds
 *   (`controlledHoldings`), and of those only the ones the seat whose screen
 *   this is can name. The giver can always name its own, so the filter acts on
 *   the other side's tray: a resource this seat has not revealed is not shown
 *   to it, as the board does not show it.
 * - **The figure** is the free copies, `lendableCopies`: copies the giver owns,
 *   has not lent and no unit or queue has spoken for. That is the reading
 *   `dealSideError` asks, so a chip never offers a copy the reducer refuses.
 * - **A row with no free copy** carries the reducer's own sentence in `error`
 *   ("every copy is already spoken for", "only on loan"), and the chip is drawn
 *   struck through with that sentence on hover, as Open borders is.
 * - **Unlike a luxury, no row is hidden** when the receiver holds its own
 *   copies: each unit spends a copy, so one more can always be of use.
 * - **A receiver that cannot use it yet** (no reveal technology) may still be
 *   lent it, because the reducer takes the loan. The chip says so on hover
 *   (`unusable`).
 * - **The copies free to build with** are `free` (`availableCopies`). A token
 *   with one says so on hover: units already built keep fighting, but the
 *   next one cannot be raised while the loan runs.
 * - **The copies on the table** are the row's own count (the ruling of
 *   2026-11-23, "Strategic resources are traded in a quantity"). A picked
 *   chip starts at `strategicStartCopies` and steps from 1 to `spare`.
 */
function strategicChoices(
  state: GameState,
  giverId: number,
  receiverId: number,
  war: boolean,
  seat: number,
): DealChoice[] {
  const viewer = playerById(state, seat);
  const receiver = playerById(state, receiverId);
  const other = giverId === seat ? receiverId : giverId;
  const rows: DealChoice[] = [];
  for (const holding of controlledHoldings(state, giverId, 'strategic')) {
    const id = holding.id;
    if (!viewer || !resourceIsVisibleTo(id, viewer.techsResearched)) continue;
    const copies = resourceCopies(state, giverId, id);
    // Asked of one copy: whether the row can be picked at all. The count on
    // the table is checked again, at its own figure, by the paper's gate.
    const error = dealSideError(state, giverId, receiverId, { strategics: [{ id, copies: 1 }] }, war);
    const spare = error !== null ? 0 : lendableCopies(state, giverId, id);
    // A borrowed copy can be built with but not lent, so the copies to lend
    // are not always the copies to build with: ask the build gate's reading.
    const free = availableCopies(state, giverId, id);
    const mine = resourceHold(state, giverId, id);
    const gate = resourceDef(id).requiresTech;
    const blind = receiver !== undefined && !resourceIsVisibleTo(id, receiver.techsResearched);
    rows.push({
      id,
      label: resourceDef(id).name,
      copies,
      spare,
      note: null,
      error,
      ...(blind && gate !== undefined ? { unusable: unusableNote(state, receiverId, seat, id, gate) } : {}),
      free,
      ...(mine.own === 0 && mine.loans.length > 0
        ? {
            borrowed: loanNote(state, seat, other, giverId, mine.loans),
            borrowedTurns: soonestLoan(mine.loans),
          }
        : {}),
    });
  }
  return rows;
}

/** The strategic group's own sentences. */
export const STRATEGIC_WORDS = {
  /** The group's line when a side has no strategic resource to show. */
  none: 'No strategic resources to lend.',
} as const;

/**
 * The copies a strategic chip puts on the table when it is picked (the user,
 * 2026-11-23: "let's have max(4,available copies) as the starting number").
 * The reading in `docs/flags.md` ("Strategic resources are traded in a
 * quantity") takes the smaller of the two, because a row cannot hold more
 * copies than the side can lend. An interface default, not a rule, as
 * `AMOUNT_STEP` is: the stepper moves it.
 */
export const STRATEGIC_START_COPIES = 4;

/** The copies a new strategic row starts at: four, or every copy the side can lend when it has fewer. */
export function strategicStartCopies(spare: number): number {
  return Math.max(1, Math.min(STRATEGIC_START_COPIES, spare));
}

/**
 * The stepper's next figure: one more or one fewer, kept from 1 to the copies
 * the side can lend (`DealChoice.spare`). A figure already above them (a
 * counter written before a unit took a copy) comes down to them on either
 * press.
 */
export function stepStrategicCopies(current: number, step: 1 | -1, spare: number): number {
  return Math.max(1, Math.min(spare, current + step));
}

/**
 * Puts a strategic row on a side's terms at this many copies, or takes it off
 * at fewer than one: the chip, its stepper and the × on the paper. A row
 * already there keeps its place. Presence is the state, as in the register:
 * a side with no row left has the line deleted.
 */
export function writeStrategicCopies(terms: DealTerms, id: ResourceId, copies: number): void {
  const rows = (terms.strategics ?? []).map((row) => ({ id: row.id, copies: row.copies }));
  const at = rows.findIndex((row) => row.id === id);
  if (copies >= 1) {
    if (at >= 0) rows[at]!.copies = copies;
    else rows.push({ id, copies });
  } else if (at >= 0) {
    rows.splice(at, 1);
  }
  if (rows.length > 0) terms.strategics = rows;
  else delete terms.strategics;
}

/**
 * "The Bors cannot use iron until they learn Bronze Panoply." The hover note
 * on a strategic chip whose receiver lacks the reveal technology. The receiver
 * is the other empire on this screen, because this seat cannot see a resource
 * it has not revealed (`strategicChoices`).
 */
export function unusableNote(
  state: GameState,
  receiverId: number,
  seat: number,
  id: ResourceId,
  gate: Parameters<typeof techDef>[0],
): string {
  const name = resourceDef(id).name.toLowerCase();
  const tech = techDef(gate).name;
  if (receiverId === seat) return `You cannot use ${name} until you learn ${tech}`;
  return `The ${seatPeople(state, receiverId)} cannot use ${name} until they learn ${tech}`;
}

/**
 * One half of a bargain, as plain lines a player reads.
 *
 * The one place terms become words, so the standing proposal, the live bargain
 * and any later chronicle line cannot drift about what a paper says. Nothing
 * folded: a bargain is a list of promises and a player is entitled to read them
 * one at a time.
 *
 * A town is named rather than numbered, and a town that is no longer on the
 * board — ceded on, razed — reads as "a town", which is the honest answer for a
 * paper written about a place that has gone.
 */
export function termLines(state: GameState, terms: DealTerms): string[] {
  const lines = termItems(state, terms).map((item) => item.text);
  if (lines.length === 0) lines.push('Nothing');
  return lines;
}

/**
 * One clause of a side's terms, as the paper prints it, with the key that
 * takes it back off the table (batch SS6): `gold`, `goldPerTurn`,
 * `luxury:<id>`, `strategic:<id>`, `openBorders` or `city:<id>`.
 */
export interface TermItem {
  key: string;
  text: string;
}

/**
 * The clauses of a side's terms, in `termLines`' order and words. `termLines`
 * is these words, with "Nothing" for an empty side; the paper draws these, so
 * each clause can be taken back on its own.
 */
export function termItems(state: GameState, terms: DealTerms): TermItem[] {
  const items: TermItem[] = [];
  const gold = terms.gold ?? 0;
  if (gold > 0) items.push({ key: 'gold', text: `${figure(gold)} gold` });
  const perTurn = terms.goldPerTurn ?? 0;
  if (perTurn > 0) items.push({ key: 'goldPerTurn', text: `${figure(perTurn)} gold a turn` });
  for (const id of terms.luxuries ?? []) items.push({ key: `luxury:${id}`, text: resourceDef(id).name });
  // A strategic row always prints its count, one copy too ("Iron ×1"), so a
  // reader never takes a row of one for a row of several.
  for (const row of terms.strategics ?? []) {
    items.push({ key: `strategic:${row.id}`, text: `${resourceDef(row.id).name} ×${figure(row.copies)}` });
  }
  if (terms.openBorders === true) items.push({ key: 'openBorders', text: 'Open borders' });
  for (const cityId of terms.cities ?? []) {
    items.push({
      key: `city:${cityId}`,
      text: state.cities.find((city) => city.id === cityId)?.name ?? 'a town',
    });
  }
  return items;
}

/**
 * Takes one clause back off a side's terms (batch SS6, the × on the paper).
 * Presence is the state on a term, exactly as in the register: a side with
 * nothing left on a line has the line deleted rather than set to nothing.
 */
export function removeTerm(terms: DealTerms, key: string): void {
  if (key === 'gold') delete terms.gold;
  else if (key === 'goldPerTurn') delete terms.goldPerTurn;
  else if (key === 'openBorders') delete terms.openBorders;
  else if (key.startsWith('luxury:')) {
    const id = key.slice('luxury:'.length);
    const kept = (terms.luxuries ?? []).filter((held) => held !== id);
    if (kept.length > 0) terms.luxuries = kept;
    else delete terms.luxuries;
  } else if (key.startsWith('strategic:')) {
    writeStrategicCopies(terms, key.slice('strategic:'.length) as ResourceId, 0);
  } else if (key.startsWith('city:')) {
    const id = Number(key.slice('city:'.length));
    const kept = (terms.cities ?? []).filter((held) => held !== id);
    if (kept.length > 0) terms.cities = kept;
    else delete terms.cities;
  }
}

/** The turns left on the loan that ends first. Called only with loans. */
function soonestLoan(loans: readonly ResourceLoan[]): number {
  return loans.reduce((least, loan) => Math.min(least, loan.turnsLeft), loans[0]?.turnsLeft ?? 0);
}

/**
 * The shortest form of a loan for a chip: the turns left on the loan that ends
 * first, "5t" (batch SS6). The lender and the whole sentence are in the chip's
 * title.
 */
export function loanTurnsMark(turns: number): string {
  return `${figure(turns)}t`;
}

/** A loan note as one plain sentence, for a chip's title: "Your copy is on loan from the Tang · 5 turns left". */
export function loanSentence(note: LoanNote): string {
  return `${note.head} ${note.parts.map((part) => `${part.from} · ${part.turns}`).join('; ')}`;
}

/**
 * "Not shown: Gold and Honey. You both own them." The tray's one line about the
 * luxuries the table leaves off (batch SS4's rule), or `null` when none are.
 */
export function hiddenLuxuriesLine(names: readonly string[]): string | null {
  if (names.length === 0) return null;
  const list =
    names.length === 1
      ? names[0]!
      : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]!}`;
  return `Not shown: ${list}. You both own ${names.length === 1 ? 'it' : 'them'}.`;
}

/**
 * The reducer's sentence for one coin term on one side, or `null` when it
 * stands (batch SS6). The gold chip's field asks it on every figure typed, so a
 * lump larger than the treasury reads as refused before it is sent.
 */
export function coinTermError(
  state: GameState,
  giverId: number,
  receiverId: number,
  key: 'gold' | 'goldPerTurn',
  amount: number,
  war: boolean,
): string | null {
  return dealSideError(state, giverId, receiverId, { [key]: amount }, war);
}

/**
 * The reducer's sentence for a whole draft, your side first, or `null` when
 * both sides stand (batch SS6). The propose control is greyed with it, so a
 * paper the reducer would throw out is not sent.
 */
export function draftError(
  state: GameState,
  seat: number,
  targetId: number,
  draft: { give: DealTerms; take: DealTerms },
  war: boolean,
): string | null {
  return (
    dealSideError(state, seat, targetId, draft.give, war) ??
    dealSideError(state, targetId, seat, draft.take, war)
  );
}

/**
 * The short line at the right of the paper's title: how long the paper runs.
 * A peace is followed by a truce (`rules.war.truceTurns`); an exchange with a
 * lasting term runs the deal length (`rules.war.dealTurns`); a paper of gold
 * and towns alone is paid once. `null` for an empty exchange, which has
 * nothing to run.
 */
export function paperRunsLine(peace: boolean, give: DealTerms, take: DealTerms): string | null {
  if (peace) return `then a truce of ${figure(RULES.war.truceTurns)} turns`;
  if (termsAreEmpty(give) && termsAreEmpty(take)) return null;
  if (!dealIsOngoing(give, take)) return 'paid once';
  return `for ${figure(RULES.war.dealTurns)} turns`;
}

/**
 * What the propose button says: "Propose peace" on a war, where it writes the
 * peace paper, and "Propose" otherwise.
 */
export function dealButtonLabel(model: DealPanelModel): string {
  return model.peace ? 'Propose peace' : 'Propose';
}

/**
 * The sentence under the active-bargain list.
 *
 * The one thing a player has to be told rather than shown: a bargain runs for a
 * fixed span and then simply stops, and a declaration ends it early. Said once,
 * at the foot, for the reason the sheet's own standing sentence is.
 */
export function dealFootSentence(): string {
  return (
    'A bargain runs for a set number of turns and then lapses on its own; anything lent comes ' +
    'home and any tribute stops. Declaring war on an empire ends every bargain with it at once.'
  );
}

// --- the audience -----------------------------------------------------------

/**
 * **What the envoy said**, as this sheet prints it.
 *
 * The interface's own shape rather than the bot's `BotDecision`, and that is
 * this file's standing bargain read one system further: the sheet never imports
 * the AI, so `main.ts` asks `answerAudience` and hands the answer down as
 * plain words. What arrives here is a sentence and its reasons — both of them
 * the bot's own, never rewritten — and one flag, because "they signed" and
 * "they sent it back" are drawn differently and a screen that had to parse a
 * sentence to tell them apart would eventually parse it wrong.
 */
export interface EnvoyAnswer {
  /** True when the answer was yes: the bargain is signed, or the peace is. */
  accepted: boolean;
  /** The envoy's sentence — the bot's own summary of what it decided. */
  sentence: string;
  /** The reasons under it, one plain line each. The bot's own terms. */
  reasons: string[];
  peace?: boolean;
  lastCopy?: string;
}

/**
 * **What this empire would sign**, as the two counter questions bring it back.
 *
 * `terms` is written from *your* side, exactly as the draft is (`DealDraft`),
 * so the sheet writes it straight in and the player may edit it before sending
 * it. `refusal` is the seat's own sentence when it will not treat at all, which
 * is a different answer from "there is no paper that would do it".
 */
interface CounterAnswer {
  terms: { give: DealTerms; take: DealTerms } | null;
  /** The bot's reasons for the counter, one plain line each. */
  reasons: string[];
  /** The seat's own sentence when it refuses to treat, or `null`. */
  refusal: string | null;
}

/**
 * What the leader says on the paper after your proposal (`quote`), and the one
 * plain line under it (`detail`). The bot's own score ledger stays off the
 * screen: these are the leader's words, not the reasons the bot weighed.
 */
export function audienceCopy(answer: EnvoyAnswer): { quote: string; detail: string } {
  if (answer.accepted) {
    return answer.peace
      ? { quote: 'Let the fighting end. We have an agreement.', detail: 'Peace agreed. The war has ended and the terms have taken effect.' }
      : { quote: 'A fair exchange. My merchants will see it done.', detail: 'Agreement signed. It is listed under Deals in force.' };
  }
  if (answer.peace) {
    return { quote: 'Not yet. I am not ready to end this war.', detail: 'You remain at war. Change the terms, or try again later.' };
  }
  if (answer.lastCopy) {
    return {
      quote: `I will not part with our last ${answer.lastCopy.toLowerCase()}. Ask for something we can spare.`,
      detail: `They keep at least one copy of ${answer.lastCopy}. Take it off the paper, or ask for something else.`,
    };
  }
  return {
    quote: 'These terms do not suit us. What else can you offer?',
    detail: 'Add something they need, ask for less, or ask what would make this work.',
  };
}

/** Draft towns cease to be offerable as soon as the relationship returns to peace. */
export function trimTownTerms(terms: DealTerms, choices: DealChoice[]): void {
  const valid = new Set(choices.filter(c=>c.error===null).map(c=>c.cityId));
  const kept = (terms.cities??[]).filter(id=>valid.has(id));
  if(kept.length)terms.cities=kept;else delete terms.cities;
}

/**
 * The words of the Declare war card (the user, 2026-11-26: no lead line and no
 * list, only "Your deals end, and all caravans return to their sender").
 */
export const WAR_CONFIRM_WORDS = {
  body: 'Your deals end, and all caravans return to their sender.',
  confirm: 'Declare war',
  cancel: 'Keep the peace',
} as const;

/**
 * **The confirm card a declaration raises**: the question, one plain sentence
 * of what the war ends, and the two answers. The card is grave: its confirm
 * is the war red with the blade, and Enter does not confirm.
 */
export function declareConfirm(name: string): ConfirmRequest {
  return {
    title: `Declare war on the ${name}?`,
    body: WAR_CONFIRM_WORDS.body,
    confirmLabel: WAR_CONFIRM_WORDS.confirm,
    cancelLabel: WAR_CONFIRM_WORDS.cancel,
    tone: 'war',
  };
}

// --- the courts at the right edge -------------------------------------------

/** The list's words. */
export const STRIP_WORDS = {
  label: 'Courts',
} as const;

/**
 * One court on the list at the right edge. The list shows the courts this
 * seat has met and no others (the user, 2026-11-19, on a blank mark for an
 * unmet court: "just hide them fully").
 */
export interface StripCourt {
  playerId: number;
  /** The court's row. */
  row: DiplomacyRow;
  /** What a screen reader says about the court: its name and where you stand. */
  label: string;
  /** True when an offer of theirs waits for your answer. */
  offer: boolean;
  /** The short word under the face: "offer", "at war", "truce 6", "at peace". */
  status: string;
  /** The name as the narrow list prints it (`shortName`). */
  short: string;
}

/** The first letter in lower case, for a status inside a label: "at war since turn 41". */
function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * A leader's name as the narrow list of courts prints it: the words before
 * " the " or " of " ("Alexander the Great" is "Alexander"), and the first word
 * of a name still longer than eleven letters ("Jayavarman VII" is
 * "Jayavarman"). The list's label and the screen reader say the whole name.
 */
export function shortName(name: string): string {
  const cut = name.split(/ (?:the|of) /)[0] ?? name;
  return cut.length > 11 ? (cut.split(' ')[0] ?? cut) : cut;
}

/** The word under a court's face on the list. */
function stripStatus(row: DiplomacyRow): string {
  if (row.waiting > 0) return 'offer';
  if (row.relation === 'war') return 'at war';
  if (row.relation === 'truce') return `truce ${figure(row.truceLeft)}`;
  if (row.pact !== null) return row.pact;
  return 'at peace';
}

/**
 * The list of courts: every court this seat has met (`diplomacyRows`, which
 * reads `diplomaticSeats`: never the barbarians, never the fallen). A court
 * with an offer waiting for your answer comes first (the approved mock-up,
 * second pass); the rest keep seat order.
 */
export function courtStrip(state: GameState, seat: number): StripCourt[] {
  const courts = diplomacyRows(state, seat).filter((row) => row.met).map((row): StripCourt => {
    const offer = row.waiting > 0;
    return {
      playerId: row.playerId,
      row,
      label: `${row.name}, ${offer ? 'an offer waits' : lowerFirst(row.status)}`,
      offer,
      status: stripStatus(row),
      short: shortName(row.name),
    };
  });
  return [...courts.filter((court) => court.offer), ...courts.filter((court) => !court.offer)];
}

/**
 * The court the screen draws: the chosen one if this seat has met it, and
 * otherwise the first on the list, which is the first court with an offer
 * waiting (the ruling of 2026-11-25: the screen opens on an offer). `null`
 * when the seat has met nobody. The list and the table read the same courts,
 * so the table can never draw a court the list hides.
 */
export function chosenCourt(strip: readonly StripCourt[], selectedId: number | null): DiplomacyRow | null {
  return (strip.find((court) => court.playerId === selectedId) ?? strip[0])?.row ?? null;
}

/**
 * Where an arrow key moves the keyboard on the list, or `null` for a key the
 * list does not take. Up and Left go to the court before, Down and Right to
 * the court after, and Home and End to the ends. The list does not wrap
 * round. Moving does not choose: Enter does.
 */
export function stripStep(strip: readonly StripCourt[], fromId: number | null, key: string): number | null {
  const met = strip.map((court) => court.playerId);
  if (met.length === 0) return null;
  const at = fromId === null ? -1 : met.indexOf(fromId);
  switch (key) {
    case 'Home':
      return met[0]!;
    case 'End':
      return met[met.length - 1]!;
    case 'ArrowUp':
    case 'ArrowLeft':
      return met[Math.max(0, at - 1)]!;
    case 'ArrowDown':
    case 'ArrowRight':
      return met[at < 0 ? 0 : Math.min(met.length - 1, at + 1)]!;
    default:
      return null;
  }
}

// --- the table: what state it is in -----------------------------------------

/** An offer of theirs on the paper: a bargain by its id, or their peace. */
export type OfferPaper = number | 'peace';

/**
 * The offer from this court that waits for your answer, or `null`. A bargain
 * of theirs comes first; at war, their standing peace offer. While one waits,
 * it is on the paper and you cannot propose (the rulings of 2026-11-25).
 */
export function offerWaiting(row: DiplomacyRow, model: DealPanelModel): OfferPaper | null {
  const deal = model.proposals.find((paper) => !paper.mine);
  if (deal !== undefined) return deal.id;
  if (row.relation === 'war' && row.theyOffered && !row.weOffered) return 'peace';
  return null;
}

/** The three grounds of the table. Each state has its own, so they are never confused. */
export type TableGround = 'offer' | 'proposal' | 'war';

/** What became of a paper. One stamped word on the paper says it. */
export type ResultKind = 'agreed' | 'denied' | 'refused';

/**
 * What the table looks like, in one answer: the layout of the two side
 * columns, the ground, the ribbon's words and mark, and whether the shelves
 * are drawn and can be used.
 *
 * - **Their offer** (and its answer): the purple ribbon on its own ground, the
 *   two portraits large, no shelves. You answer before you can propose.
 * - **Your proposal**: blue, with both shelves.
 * - **At war**: red, with both shelves and the peace terms.
 */
export interface TableView {
  /** `letter`: two large portraits and no shelves. `bench`: both shelves. */
  mode: 'letter' | 'bench';
  ground: TableGround;
  ribbon: string;
  ribbonMark: CourtMarkId | null;
  /** The shelves and the paper take presses. */
  edit: boolean;
}

/** The words of the ribbon and the paper's controls. Plain, and no figures. */
export const COURT_WORDS = {
  theirOffer: 'Their offer',
  accepted: 'accepted',
  denied: 'denied',
  yourProposal: 'Your proposal',
  waitingAnswer: 'waiting for their answer',
  theirAnswer: 'Their answer',
  warTerms: 'At war · your peace terms',
  youGive: 'You give',
  you: 'You',
  accept: 'Accept',
  deny: 'Deny',
  change: 'Change the terms',
  ask: 'What would make this work?',
  clear: 'Clear',
  makeProposal: 'Make a proposal',
  newProposal: 'New proposal',
  seeDeals: 'See deals in force',
  withdraw: 'Withdraw your offer',
  declare: 'Declare war',
  pact: 'Friendship and alliances',
  dealsInForce: 'Deals in force',
  towns: 'Independent towns',
  relations: 'Relations',
  relationsHint: 'How the other empires stand with each other',
  atWar: 'At war',
  allies: 'Allies',
  friends: 'Friends',
  truces: 'Truce',
  noTies: 'At peace with everyone you know, with no friends or allies.',
  unmetAll: 'You have not met another empire yet.',
  returnToOffers: 'Return to offers',
  noDeals: 'No deal is in force.',
  turnsLeft: 'turns left',
  youGet: 'You get',
  received: 'Received',
  findTown: 'Find a town',
  takenInWar: 'Taken in this war',
  heldBefore: 'Held before the war',
  emptyExchange: 'Press goods on either side, or drag them here.',
  emptyPeace: 'A peace with no terms. Add towns or gold from either side, or propose it as it is.',
  nothing: 'nothing',
  once: 'once',
  aTurn: 'a turn',
  agreed: 'Agreed',
  deniedStamp: 'Denied',
  refused: 'Refused',
  thinking: 'One moment. Let me consider it.',
  offerQuote: 'Here is what I propose.',
  peaceOfferQuote: 'Here are my terms for peace.',
  counterYes: 'These are terms I could agree to.',
  counterNo: 'There is no exchange I can offer you today.',
  counterNoPeace: 'I am not ready to offer terms.',
  deniedLine: 'You denied this offer. Nothing changes hands.',
  yourOfferStands: 'Your offer stands until they answer it.',
  nobody: 'No other empires remain',
  unmet: 'No contacts yet',
  meetHint: 'Find another empire’s borders, a town or a unit to open talks with its leader.',
} as const;

/** What `tableView` needs to know about the table. */
export interface TableFacts {
  /** An offer of theirs waits (`offerWaiting`). */
  offerOpen: boolean;
  /** The result on the paper, if any. */
  result: { kind: ResultKind; theirs: boolean; peace: boolean } | null;
  /** The two empires are at war. */
  war: boolean;
  /** Your own offer to them stands and they have not answered it. */
  waiting: boolean;
  /** Their answer to your paper is on its way. */
  thinking: boolean;
}

export function tableView(facts: TableFacts): TableView {
  const { result } = facts;
  if (result !== null && result.theirs) {
    return {
      mode: 'letter',
      ground: 'offer',
      ribbon: `${COURT_WORDS.theirOffer} · ${result.kind === 'agreed' ? COURT_WORDS.accepted : COURT_WORDS.denied}`,
      ribbonMark: 'envelope',
      edit: false,
    };
  }
  if (facts.offerOpen) {
    return { mode: 'letter', ground: 'offer', ribbon: COURT_WORDS.theirOffer, ribbonMark: 'envelope', edit: false };
  }
  if (result !== null) {
    return {
      mode: 'bench',
      ground: result.peace || facts.war ? 'war' : 'proposal',
      ribbon: COURT_WORDS.theirAnswer,
      ribbonMark: null,
      edit: result.kind === 'refused' && !facts.thinking,
    };
  }
  if (facts.waiting) {
    return {
      mode: 'bench',
      ground: facts.war ? 'war' : 'proposal',
      ribbon: `${COURT_WORDS.yourProposal} · ${COURT_WORDS.waitingAnswer}`,
      ribbonMark: null,
      edit: false,
    };
  }
  return {
    mode: 'bench',
    ground: facts.war ? 'war' : 'proposal',
    ribbon: facts.war ? COURT_WORDS.warTerms : COURT_WORDS.yourProposal,
    ribbonMark: facts.war ? 'war' : null,
    edit: !facts.thinking,
  };
}

// --- the paper: goods grouped by kind -----------------------------------------

/** The kinds of goods. Each has its own heading on the shelves and on the paper. */
export type GoodsKind = 'luxury' | 'strategic' | 'gold' | 'other' | 'town';

/** Each kind's heading. */
export const GOODS_HEADINGS: Readonly<Record<GoodsKind, string>> = {
  luxury: 'Luxuries',
  strategic: 'Strategic resources',
  gold: 'Gold',
  other: 'Other terms',
  town: 'Towns',
};

/** The paper's order of kinds. */
export const PAPER_KINDS: readonly GoodsKind[] = ['luxury', 'strategic', 'gold', 'other', 'town'];

/**
 * The shelves' order of kinds: gold and the other terms first, side by side,
 * then the luxuries and the strategic resources, and the towns last (the
 * user, 2026-11-26: "move towns to bottom"). Towns are on a shelf only in a
 * peace.
 */
export const SHELF_KINDS: readonly GoodsKind[] = ['gold', 'other', 'luxury', 'strategic', 'town'];

/** Which kind a clause of `termItems` is, by its key. */
export function termKind(key: string): GoodsKind {
  if (key === 'gold' || key === 'goldPerTurn') return 'gold';
  if (key === 'openBorders') return 'other';
  if (key.startsWith('luxury:')) return 'luxury';
  if (key.startsWith('strategic:')) return 'strategic';
  return 'town';
}

/** One row of the paper: a kind's heading and what each side gives of it. */
export interface PaperGroup {
  kind: GoodsKind;
  label: string;
  give: TermItem[];
  take: TermItem[];
}

/**
 * The paper's rows: one for each kind either side gives, in `PAPER_KINDS`'
 * order, each with your clauses and theirs (`termItems`). A kind neither side
 * gives has no row.
 */
export function paperGroups(state: GameState, give: DealTerms, take: DealTerms): PaperGroup[] {
  const mine = termItems(state, give);
  const theirs = termItems(state, take);
  const groups: PaperGroup[] = [];
  for (const kind of PAPER_KINDS) {
    const group: PaperGroup = {
      kind,
      label: GOODS_HEADINGS[kind],
      give: mine.filter((item) => termKind(item.key) === kind),
      take: theirs.filter((item) => termKind(item.key) === kind),
    };
    if (group.give.length > 0 || group.take.length > 0) groups.push(group);
  }
  return groups;
}

/** One part of a sentence on the paper. `strong` parts name the goods. */
export interface WordPart {
  text: string;
  strong?: true;
}

/** A whole number as the paper prints it: "4820", never "4.8k". */
export function whole(value: number): string {
  return String(Math.round(value));
}

/** "a", "a and b", "a, b and c". */
function listWords(items: readonly string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]!}`;
}

/**
 * What one side gives, as the paper's sentence names it: the lasting goods
 * "for 20 turns", gold paid "at once" and towns "for good", with the goods in
 * bold. More than four lasting goods are "the 9 goods listed", and more than
 * three towns are "5 towns", so a long deal stays one line or two.
 */
export function termsWords(state: GameState, terms: DealTerms): WordPart[] {
  const lasting: string[] = [];
  for (const id of terms.luxuries ?? []) lasting.push(resourceDef(id).name);
  for (const row of terms.strategics ?? []) lasting.push(`${whole(row.copies)} ${resourceDef(row.id).name}`);
  if ((terms.goldPerTurn ?? 0) > 0) lasting.push(`${whole(terms.goldPerTurn!)} gold a turn`);
  if (terms.openBorders === true) lasting.push('open borders');
  const parts: WordPart[][] = [];
  if (lasting.length > 0) {
    parts.push([
      { text: lasting.length > 4 ? `the ${whole(lasting.length)} goods listed` : listWords(lasting), strong: true },
      { text: ` for ${whole(RULES.war.dealTurns)} turns` },
    ]);
  }
  if ((terms.gold ?? 0) > 0) parts.push([{ text: `${whole(terms.gold!)} gold`, strong: true }, { text: ' at once' }]);
  const towns = (terms.cities ?? []).map((id) => state.cities.find((city) => city.id === id)?.name ?? 'a town');
  if (towns.length > 0) {
    parts.push([
      { text: towns.length > 3 ? `${whole(towns.length)} towns` : listWords(towns), strong: true },
      { text: ' for good' },
    ]);
  }
  if (parts.length === 0) return [{ text: COURT_WORDS.nothing }];
  const out: WordPart[] = [];
  parts.forEach((part, index) => {
    if (index > 0) out.push({ text: index === parts.length - 1 ? ' and ' : ', ' });
    out.push(...part);
  });
  return out;
}

/** The line under an agreed paper: what each side now gets. */
export function agreedSentence(
  state: GameState,
  name: string,
  terms: { give: DealTerms; take: DealTerms },
  peace: boolean,
): WordPart[] {
  const lead: WordPart[] = peace ? [{ text: 'The war is over. ' }] : [];
  if (termsAreEmpty(terms.give) && termsAreEmpty(terms.take)) {
    return [...lead, { text: 'Neither side gives anything.' }];
  }
  return [
    ...lead,
    { text: 'You now get ' },
    ...termsWords(state, terms.take),
    { text: `. ${name} gets ` },
    ...termsWords(state, terms.give),
    { text: '.' },
  ];
}

/**
 * The towns of one side for the towns list: those taken in this war first
 * (`DealChoice.taken`), then the rest, each largest first. Ties keep the
 * board's own order.
 */
export function townGroups(choices: readonly DealChoice[]): { taken: DealChoice[]; held: DealChoice[] } {
  const bySize = (a: DealChoice, b: DealChoice): number => (b.population ?? 0) - (a.population ?? 0);
  return {
    taken: choices.filter((choice) => choice.taken === true).sort(bySize),
    held: choices.filter((choice) => choice.taken !== true).sort(bySize),
  };
}

/** The towns list has a field to find a town by name when a side holds more than this many. */
export const TOWN_FIND_FROM = 8;

/** Does a town's name hold what was typed in the find field? Case does not matter. */
export function townMatches(name: string, typed: string): boolean {
  const text = typed.trim().toLowerCase();
  return text === '' || name.toLowerCase().includes(text);
}

// --- deals in force -----------------------------------------------------------

/** One accepted deal still in force, as the Deals in force panel lists it. */
export interface InForceDeal {
  id: number;
  /** The other empire. */
  playerId: number;
  name: string;
  people: string;
  /** What this seat gives under it, and what it gets: the terms that still stand. */
  give: DealTerms;
  take: DealTerms;
  turnsLeft: number;
  /** Signed this turn: the panel marks it. */
  fresh: boolean;
}

/**
 * **Deals in force**: every accepted deal of this seat that still stands, with
 * every court, the newest first (the ruling of 2026-11-25: the deals button
 * lists accepted deals only). Offers are never here: an offer of theirs is on
 * the paper, and yours waits on theirs. A deal's row keeps only what still
 * stands (`ongoingPart` in `deals.ts`), so a lump of gold paid at signing is
 * not listed.
 */
export function dealsInForce(state: GameState, seat: number): InForceDeal[] {
  const list: InForceDeal[] = [];
  for (const deal of state.deals) {
    const turnsLeft = dealTurnsLeft(state, deal);
    if (turnsLeft <= 0) continue;
    const other = otherSeatOf(deal, seat);
    if (other === null) continue;
    list.push({
      id: deal.id,
      playerId: other,
      name: seatName(state, other),
      people: seatPeople(state, other),
      give: sideGivenBy(deal, seat),
      take: sideTakenBy(deal, seat),
      turnsLeft,
      fresh: turnsLeft >= RULES.war.dealTurns,
    });
  }
  // The newest first: the latest end, then the latest signing.
  return list.sort((x, y) => y.turnsLeft - x.turnsLeft || y.id - x.id);
}

// --- the sheet --------------------------------------------------------------

interface DiplomacyScreenOptions {
  overlay: HTMLElement;
  body: HTMLElement;
  closeButton: HTMLElement;
  trigger?: HTMLElement;
  /**
   * The other controls that open this sheet, for the focus return and the
   * `aria-expanded` mirror. Batch SS2 used it for a bar tab beside the corner
   * panel's quick button; since batch SS2b each sheet has one door, so nothing
   * passes it today. See `modalShell.ts`.
   */
  doors?: () => readonly (HTMLElement | null | undefined)[];
  getState: () => GameState;
  getPlayerId: () => number;
  /** Sends `declareWar`. The screen never mutates state itself. */
  declareWar: (targetId: number) => void;
  /**
   * Sends `proposePeace` or `withdrawPeace`: `standing` says which.
   *
   * `offered` is the paper, when the player wrote one: absent means the bare
   * offer, which signs whatever is already on the table (`setPeaceOffer`).
   */
  offerPeace: (
    targetId: number,
    standing: boolean,
    offered?: { give: DealTerms; take: DealTerms },
  ) => void;
  /** Sends `proposeDeal`. The screen never mutates state itself. */
  proposeDeal: (targetId: number, give: DealTerms, take: DealTerms) => void;
  /** Sends `acceptDeal` or `declineDeal`: `accept` says which. */
  answerDeal: (dealId: number, accept: boolean) => void;
  /** Sends `declinePeace`: their peace offer, and its paper, come off the table. */
  declinePeace: (targetId: number) => void;
  /**
   * **The audience** (`docs/war-diplomacy.md` §12): the paper just sent is put
   * to the empire it was sent to, and their answer comes back at once.
   *
   * `null` when nobody answered (a human seat, or a paper that is no longer
   * there), and then the paper stands. Handed in rather than reached for, as
   * `askConfirm` is: the answer is the bot's, and this file never imports the
   * bot. `dealId` names a standing bargain; absent means the peace paper.
   *
   * May answer later, as a promise: the game page asks the bot in a worker so
   * the press does not freeze the page. The paper shows the leader thinking
   * until the answer arrives.
   */
  askAudience?: (targetId: number, dealId?: number) => EnvoyAnswer | null | Promise<EnvoyAnswer | null>;
  /**
   * *"What would make this work?"*: a **pure read** of the bot's own
   * valuation (`counterTerms`), and nothing is sent. The terms come back and
   * are written onto the paper, where the player may edit them before
   * proposing. A paper that asks for nothing asks what they would give for it.
   */
  askCounter?: (targetId: number, give: DealTerms, take: DealTerms) => CounterAnswer | null;
  /** Sends `withdrawDeal`. */
  withdrawDeal: (dealId: number) => void;
  /** Raises the interface's own confirm card. See `confirmCard.ts`. */
  askConfirm: (request: ConfirmRequest, run: () => void) => void;
  /** Opens the card for a friendship with this court (`pactCard.ts`). */
  openPact: (targetId: number) => void;
  /** Opens the sheet of an independent town (`townSheet.ts`). */
  openTown: (cityId: number) => void;
  onOpen?: () => void;
}

export interface DiplomacyScreen {
  readonly isOpen: boolean;
  /**
   * Opens the sheet on a court, or, with no court named, on the first court
   * with an offer waiting. A court's waiting offer is always on its paper
   * first; `offer` names it, as the notice by the turn button does.
   */
  open(targetId?: number, offer?: OfferPaper): void;
  close(): void;
  toggle(): void;
  refresh(): void;
  dispose(): void;
}

/**
 * A court's shield: cut from the seat's colour, with its charge in the metal
 * (`heraldryFor`). Two sizes. Exported for the deal notice by the turn
 * button, so the two places that name a court draw it the same way.
 */
export function courtSeal(state: GameState, playerId: number, size: 'small' | 'large'): HTMLElement {
  const player = playerById(state, playerId);
  const inks = seatInks(player);
  const badge = element('span', `dp-seal is-${size}`);
  badge.style.setProperty('--court', inks.primary);
  badge.style.setProperty('--metal', leaderBannerInk(player?.leader, inks.primary, inks.secondary));
  const mark = element('span', 'dp-seal-mark');
  mark.style.setProperty(
    '--charge',
    `url("${heraldryMarkDataUri(heraldryFor(playerId, player?.charge, player?.leader))}")`,
  );
  badge.setAttribute('aria-hidden', 'true');
  badge.append(mark);
  return badge;
}

/**
 * A court's banner, for the list of courts: the game's banner shape
 * (`src/art/leaderBanners.ts`) cut from the seat's colour, with its charge in
 * the banner's ink (`heraldryFor`, `leaderBannerInk`). It is the pennant the
 * Standings hang over each seat (`victoryScreen.ts`), drawn here with a clip
 * and a mask so it needs no SVG. The user, 2026-11-27 (`docs/flags.md` part K):
 * the list shows "their civ banners and not the leader portrait".
 */
function courtBanner(state: GameState, playerId: number): HTMLElement {
  const player = playerById(state, playerId);
  const inks = seatInks(player);
  const banner = element('span', 'dp-banner');
  banner.setAttribute('aria-hidden', 'true');
  if (inks.primary !== '') banner.style.setProperty('--court', inks.primary);
  banner.style.setProperty('--metal', leaderBannerInk(player?.leader, inks.primary, inks.secondary));
  const mark = element('span', 'dp-banner-mark');
  mark.style.setProperty(
    '--charge',
    `url("${heraldryMarkDataUri(heraldryFor(playerId, player?.charge, player?.leader))}")`,
  );
  banner.append(element('span', 'dp-banner-field'), mark);
  return banner;
}

/**
 * A court mark (`src/art/courtMarks.ts`) as a span that masks `currentColor`
 * through the mark, so it takes the ink of the text beside it. Its size is the
 * board's box, handed to the stylesheet as two custom properties so a rule
 * may draw it smaller. Exported for the deal notice.
 */
export function courtMarkNode(id: CourtMarkId, className: string): HTMLElement {
  const node = element('span', `court-mark is-${id} ${className}`);
  node.setAttribute('aria-hidden', 'true');
  node.style.setProperty('--court-mark', `url("${courtMarkDataUri(id)}")`);
  node.style.setProperty('--court-mark-w', `${COURT_MARKS[id].width}px`);
  node.style.setProperty('--court-mark-h', `${COURT_MARKS[id].height}px`);
  return node;
}

function button(className: string, label: string): HTMLButtonElement {
  const node = element('button', className, label) as HTMLButtonElement;
  node.type = 'button';
  return node;
}

/**
 * One empire's half of a paper being written, kept between redraws.
 *
 * The interface's own state: a draft is not a command, and nothing in the
 * simulation has heard of it. It is held per empire, so a player who writes
 * half a bargain, looks at another court and comes back finds their paper
 * where they left it.
 */
interface DealDraft {
  give: DealTerms;
  take: DealTerms;
}

/** A whole number off a field, floored at nothing. Never `NaN`. */
function readAmount(value: string): number {
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/**
 * What the stepper beside a gold figure adds or takes away. An interface
 * convenience, not a rule: any whole figure can be typed.
 */
const AMOUNT_STEP = { gold: 10, goldPerTurn: 1 } as const;

/**
 * The figure a gold token puts on the paper when it is pressed: fifty gold
 * once (or all the treasury holds, when it holds less), or three gold a turn.
 * An interface default, not a rule: the stepper and the field move it.
 */
export const AMOUNT_START = { gold: 50, goldPerTurn: 3 } as const;

/** Terms copied, so a draft written from an offer never shares arrays with the register. */
function copyTerms(terms: DealTerms): DealTerms {
  return JSON.parse(JSON.stringify(terms)) as DealTerms;
}

/**
 * Every leader's face, by id, built once when the sheet first draws a court.
 * The portrait window (`leaderPortraitNode`) takes a face; `leaderFaces`
 * words every leader's cards, so it is asked once and kept.
 */
let leaderFaceById: Map<string, ReturnType<typeof leaderFaces>[number]> | null = null;

function leaderFaceOf(leader: string | undefined): ReturnType<typeof leaderFaces>[number] | null {
  if (leader === undefined) return null;
  leaderFaceById ??= new Map(leaderFaces().map((face) => [face.id, face]));
  return leaderFaceById.get(leader) ?? null;
}

/**
 * A court's picture: the setup step's 3:4 portrait window
 * (`leaderPortraitNode`), with the leader's portrait when one exists and the
 * seat's charge on its ink until then.
 */
function courtPicture(state: GameState, playerId: number): HTMLElement {
  const player = playerById(state, playerId);
  return leaderPortraitNode(leaderFaceOf(player?.leader), {
    color: player?.color ?? '',
    ...(player?.secondary === undefined ? {} : { secondary: player.secondary }),
    charge: heraldryFor(playerId, player?.charge, player?.leader),
  });
}

/**
 * A court's face in a small circle, for the Deals in force panel: the
 * portrait zoomed and moved so the face point
 * (`leaderPortraitFace`) is in the middle, or the charge on its ink.
 */
function courtFace(state: GameState, playerId: number): HTMLElement {
  const holder = element('span', 'dp-face');
  holder.setAttribute('aria-hidden', 'true');
  const player = playerById(state, playerId);
  // The ring is the seat's own ink.
  holder.style.setProperty('--dp-ring', seatInks(player).primary);
  const url = player?.leader === undefined ? null : leaderPortraitUrl(player.leader);
  if (url === null || player?.leader === undefined) {
    holder.append(courtPicture(state, playerId));
    return holder;
  }
  // The picture at 240% of the circle's width (and 4:3 of that high), moved
  // so the face point sits in the middle; a percentage position keeps it so
  // at any size.
  const zoom = 2.4;
  const face = leaderPortraitFace(player.leader);
  const along = (point: number, size: number): number => Math.min(1, Math.max(0, (0.5 - point * size) / (1 - size)));
  holder.style.backgroundImage = `url("${url}")`;
  holder.style.backgroundSize = `${zoom * 100}% auto`;
  holder.style.backgroundPosition = `${(along(face.x, zoom) * 100).toFixed(1)}% ${(along(face.y, (zoom * 4) / 3) * 100).toFixed(1)}%`;
  holder.dataset.picture = 'painted';
  return holder;
}

/** The gold coin, as a span masked by the gold yield mark. */
function coinNode(className: string): HTMLElement {
  const node = element('span', `dp-coin ${className}`);
  node.setAttribute('aria-hidden', 'true');
  node.style.setProperty('--dp-coin-mark', `url("${yieldMarkDataUri('gold')}")`);
  return node;
}

/** Puts a sentence of `WordPart`s into an element, the goods in bold. */
function writeWords(node: HTMLElement, parts: readonly WordPart[]): HTMLElement {
  for (const part of parts) node.append(part.strong === true ? element('b', '', part.text) : part.text);
  return node;
}

/** A sentence from the simulation or the bot, printed plainly: no raw keyword ref ever reaches the screen. */
function plain(text: string): string {
  return stripRefs(text);
}

/**
 * The result on the paper (the rulings of 2026-11-25 and 2026-11-26): one
 * stamped word, the paper's ground, the goods each side received and one
 * plain line. It lives on the paper, where the player is looking, and
 * nowhere else.
 */
interface PaperResult {
  seatId: number;
  kind: ResultKind;
  /** Their offer (answered by you), or your proposal (answered by them). */
  theirs: boolean;
  /** The paper's terms from your side: `give` is what you give. */
  terms: DealDraft;
  peace: boolean;
  /** The leader's words on the paper, or `null`. */
  quote: string | null;
  /** The one plain line under the paper. */
  line: WordPart[];
}

/** A drag in progress: the token or chip, where it started, and its ghost once it moves. */
interface DragState {
  el: HTMLElement;
  x: number;
  y: number;
  touch: boolean;
  /** A towns list row: a mostly upright touch move scrolls the list instead. */
  slow: boolean;
  ghost: HTMLElement | null;
  dx: number;
  dy: number;
}

/** How far a press must move, in px across and down together, before it is a drag. */
const DRAG_START_PX = 7;

export function createDiplomacyScreen(options: DiplomacyScreenOptions): DiplomacyScreen {
  const { overlay, body, closeButton, trigger } = options;

  /** The half-written papers, one per empire, by seat id. See `DealDraft`. */
  const drafts = new Map<number, DealDraft>();

  /**
   * Which court the table is showing. A fact about *this* opening: a sheet
   * opened tomorrow starts on the first court with an offer waiting.
   */
  let selectedId: number | null = null;
  let draftSeat = options.getPlayerId();
  let draftGame = options.getState();

  /** The result on the paper, for one court. See `PaperResult`. */
  let result: PaperResult | null = null;
  /** The leader's words after "What would make this work?", for one court. */
  let said: { seatId: number; quote: string } | null = null;
  /** The seat whose answer is on its way from the bot worker, or `null`. */
  let considering: number | null = null;
  /** Counts audiences asked, so an answer that arrives after a newer question is dropped. */
  let audiencesAsked = 0;
  /** The last refused token pressed, and the reducer's sentence for it. */
  let refusal: { seatId: number; half: 'give' | 'take'; kind: GoodsKind; text: string } | null = null;
  /** A control to focus after the next draw, by its `data-focus` key. */
  let focusAfter: string | null = null;
  /** The panel open over the right of the table: the deals in force, the independent towns, or neither. */
  let sidePanel: 'deals' | 'towns' | 'relations' | null = null;
  /** What was typed in each towns list's find field. */
  const find: Record<'give' | 'take', string> = { give: '', take: '' };
  /** Set by an agreement: the next draw sends the goods to each side. */
  let fly = false;
  /** The drag in progress, if any. */
  let drag: DragState | null = null;
  /** The click that ends a drag is not a press. */
  let eatClick = false;
  /** The court's model of this draw, for the steppers on the paper. */
  let liveModel: DealPanelModel | null = null;

  function draftFor(playerId: number): DealDraft {
    let draft = drafts.get(playerId);
    if (!draft) {
      draft = { give: {}, take: {} };
      drafts.set(playerId, draft);
    }
    return draft;
  }

  /** Forgets the talk at one table when the player turns to another court. */
  function forgetTalk(): void {
    result = null;
    said = null;
    refusal = null;
    find.give = '';
    find.take = '';
  }

  /** The motion rule: with reduced motion nothing flies. */
  function still(): boolean {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  // --- the head ---------------------------------------------------------------

  /**
   * The head's one door: "Deals in force" with the count of accepted deals in
   * force. It opens the panel over the right of the table.
   */
  function paintHead(state: GameState, seat: number): void {
    const slot = overlay.querySelector<HTMLElement>('.dp-head-acts');
    if (!slot) return;
    const count = dealsInForce(state, seat).length;
    const door = button(`dp-door${sidePanel === 'deals' ? ' is-on' : ''}`, '');
    door.dataset.focus = 'deals-door';
    door.setAttribute('aria-expanded', String(sidePanel === 'deals'));
    door.setAttribute('aria-controls', 'diplomacy-deals');
    const mark = element('span', 'dp-door-mark');
    mark.setAttribute('aria-hidden', 'true');
    mark.style.setProperty('--dp-door-mark', `url("${diplomacyMarkDataUri()}")`);
    door.append(mark, COURT_WORDS.dealsInForce, element('b', 'dp-fig', whole(count)));
    door.title = dealFootSentence();
    door.addEventListener('click', () => {
      sidePanel = sidePanel === 'deals' ? null : 'deals';
      focusAfter = sidePanel === null ? 'deals-door' : 'deals-return';
      draw();
    });
    slot.replaceChildren(door);
    const relationsDoor = button(`dp-door${sidePanel === 'relations' ? ' is-on' : ''}`, COURT_WORDS.relations);
    relationsDoor.dataset.focus = 'relations-door';
    relationsDoor.title = COURT_WORDS.relationsHint;
    relationsDoor.setAttribute('aria-expanded', String(sidePanel === 'relations'));
    relationsDoor.setAttribute('aria-controls', 'diplomacy-relations');
    relationsDoor.addEventListener('click', () => {
      sidePanel = sidePanel === 'relations' ? null : 'relations';
      focusAfter = sidePanel === null ? 'relations-door' : 'deals-return';
      draw();
    });
    slot.prepend(relationsDoor);
    // A game with no independent towns, and a seat that has met none, has no second door.
    const towns = metTowns(state, seat).length;
    if (towns === 0) return;
    const townDoor = button(`dp-door${sidePanel === 'towns' ? ' is-on' : ''}`, '');
    townDoor.dataset.focus = 'towns-door';
    townDoor.setAttribute('aria-expanded', String(sidePanel === 'towns'));
    townDoor.setAttribute('aria-controls', 'diplomacy-towns');
    townDoor.append(COURT_WORDS.towns, element('b', 'dp-fig', whole(towns)));
    townDoor.addEventListener('click', () => {
      sidePanel = sidePanel === 'towns' ? null : 'towns';
      focusAfter = sidePanel === null ? 'towns-door' : 'deals-return';
      draw();
    });
    slot.prepend(townDoor);
  }

  /** Shuts the panel over the table and gives the keyboard back to its door. */
  function closePanel(): void {
    focusAfter = `${sidePanel ?? 'deals'}-door`;
    sidePanel = null;
    draw();
  }

  // --- the list of courts ------------------------------------------------------

  /** Puts another court on the table and keeps the keyboard on its face. */
  function choose(playerId: number): void {
    if (playerId !== selectedId) {
      selectedId = playerId;
      // What one court said is about one table.
      forgetTalk();
    }
    sidePanel = null;
    focusAfter = `court:${playerId}`;
    draw();
  }

  /**
   * One court on the list: its banner (`courtBanner`), a badge for an offer
   * that waits (the envelope, on the offer's purple) or a war, its short name
   * and one word of where you stand. The list is a list box: the chosen court
   * holds the one tab stop, the arrow keys move between courts (`stripStep`),
   * and Enter or a press chooses.
   */
  function drawCourt(state: GameState, court: StripCourt, chosenId: number | null): HTMLElement {
    const row = court.row;
    const active = row.playerId === chosenId;
    const node = button(`dp-court is-${row.relation}${court.offer ? ' has-offer' : ''}`, '');
    node.setAttribute('role', 'option');
    node.setAttribute('aria-selected', String(active));
    node.setAttribute('aria-label', court.label);
    node.tabIndex = active ? 0 : -1;
    node.dataset.focus = `court:${row.playerId}`;
    node.dataset.court = String(row.playerId);
    node.title = court.label;
    node.append(courtBanner(state, row.playerId));
    if (court.offer) {
      const badge = element('span', 'dp-court-badge is-offer');
      badge.append(courtMarkNode('envelope', 'dp-badge-mark'));
      node.append(badge);
    } else if (row.relation === 'war') {
      const badge = element('span', 'dp-court-badge is-war');
      badge.append(courtMarkNode('war', 'dp-badge-mark'));
      node.append(badge);
    }
    node.append(element('span', 'dp-court-name', court.short));
    node.append(element('span', `dp-court-st${court.offer ? ' is-offer' : row.relation === 'war' ? ' is-war' : ''}`, court.status));
    node.addEventListener('click', () => choose(row.playerId));
    return node;
  }

  function drawRail(state: GameState, strip: readonly StripCourt[], chosen: DiplomacyRow | null): HTMLElement {
    const rail = element('nav', 'dp-rail');
    rail.setAttribute('aria-label', STRIP_WORDS.label);
    rail.append(element('span', 'dp-rail-head', STRIP_WORDS.label));
    const list = element('div', 'dp-rail-list');
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', STRIP_WORDS.label);
    list.setAttribute('aria-orientation', 'vertical');
    list.dataset.scroll = 'rail';
    for (const court of strip) list.append(drawCourt(state, court, chosen?.playerId ?? null));
    rail.append(list);
    return rail;
  }

  // --- the two sides -------------------------------------------------------------

  /**
   * A seat at the table: the portrait, the name and the treasury, and for the
   * leader where you stand. Both portraits are the same size in every state,
   * and never larger than the picture holds (the CSS caps them).
   */
  function drawSeat(state: GameState, playerId: number, you: boolean, row: DiplomacyRow | null): HTMLElement {
    const seat = element('div', 'dp-seat');
    const picture = courtPicture(state, playerId);
    picture.classList.add('dp-portrait');
    picture.dataset.seat = String(playerId);
    if (fly) picture.classList.add('is-got');
    const who = element('div', 'dp-who');
    const name = seatName(state, playerId);
    const people = seatPeople(state, playerId);
    who.append(element('span', 'dp-who-name', you ? COURT_WORDS.you : name));
    who.append(element('span', 'dp-who-of', you ? `${shortName(name)} of the ${people}` : `the ${people}`));
    if (row !== null) {
      const pill = element('span', `dp-who-st is-${row.relation}`, row.status);
      who.append(pill);
    }
    const gold = element('span', 'dp-who-gold');
    gold.append(element('b', 'dp-fig', whole(playerById(state, playerId)?.gold ?? 0)), coinNode('is-small'));
    gold.title = 'Gold in the treasury';
    who.append(gold);
    seat.append(picture, who);
    return seat;
  }

  /** A group of a shelf: its heading and its tokens. No small text under a heading. */
  function shelfGroup(kind: GoodsKind, extra = ''): { block: HTMLElement; tokens: HTMLElement } {
    const block = element('section', `dp-grp is-${kind}${extra}`);
    block.append(element('h4', 'dp-grp-h', GOODS_HEADINGS[kind]));
    const tokens = element('div', 'dp-grp-t');
    block.append(tokens);
    return { block, tokens };
  }

  /**
   * One token on a shelf: a good a side may put on the paper. A press puts it
   * on the paper, or takes it back when it is there; a drag to the table does
   * the same. A token the reducer refuses (`dealSideError`, `openBordersError`)
   * stays focusable, and a press shows the reducer's sentence under its group.
   */
  function drawToken(
    row: DiplomacyRow,
    half: 'give' | 'take',
    kind: GoodsKind,
    key: string,
    label: string,
    picked: boolean,
    error: string | null,
    view: TableView,
    write: (on: boolean) => void,
    extra: { id?: ResourceId; count?: number | null; titles?: string[] } = {},
  ): HTMLElement {
    const token = button(`dp-tok is-${kind}${picked ? ' is-on' : ''}${error !== null ? ' is-refused' : ''}`, '');
    token.dataset.tok = '';
    token.dataset.half = half;
    token.dataset.key = key;
    token.dataset.focus = `tok:${half}:${key}`;
    token.setAttribute('aria-pressed', String(picked));
    const disc = element('span', 'dp-tok-disc');
    if (kind === 'gold') disc.append(coinNode('is-tok'));
    else if (kind === 'other') disc.append(courtMarkNode('arrow', 'dp-tok-mark'));
    else if (extra.id !== undefined) disc.append(resourceMarkNode(extra.id));
    if (extra.count !== undefined && extra.count !== null) disc.append(element('span', 'dp-tok-n', whole(extra.count)));
    token.append(disc, element('span', 'dp-tok-name', label));
    const titles = [...(extra.titles ?? [])];
    if (error !== null) titles.unshift(plain(error));
    const verb = picked ? 'On the paper. Press to take it back.' : 'Press, or drag it to the paper.';
    token.title = [label, ...titles, error === null ? verb : ''].filter((text) => text !== '').join('. ');
    token.setAttribute('aria-label', token.title);
    if (!view.edit) {
      token.disabled = true;
      return token;
    }
    if (error !== null) {
      token.setAttribute('aria-disabled', 'true');
      token.addEventListener('click', () => {
        refusal = { seatId: row.playerId, half, kind, text: plain(error) };
        draw();
      });
      return token;
    }
    token.addEventListener('click', () => {
      write(!picked);
      refusal = null;
      said = null;
      if (result?.kind === 'refused') result = null;
      draw();
    });
    return token;
  }

  /**
   * One side's shelf: every good that side may put on the paper, under its
   * heading, in `SHELF_KINDS`' order (towns last, and only in a peace). The
   * shelf scrolls by itself. A luxury both sides own is left off (the luxury
   * rule, batch SS4), and the Luxuries heading names them on hover. A luxury
   * either side holds only on loan is left off too, and is not named
   * (`luxuryRowShow`, 2026-11-27).
   */
  function drawShelf(row: DiplomacyRow, model: DealPanelModel, side: DealSideModel, terms: DealTerms, half: 'give' | 'take', view: TableView): HTMLElement {
    const shelf = element('div', `dp-shelf${view.edit ? '' : ' is-off'}`);
    shelf.dataset.scroll = `shelf:${half}`;
    const receiver = half === 'give' ? row.playerId : options.getPlayerId();
    const state = options.getState();

    // Gold and the other terms share the first line.
    const pair = element('div', 'dp-grp-pair');
    const gold = shelfGroup('gold');
    for (const key of ['gold', 'goldPerTurn'] as const) {
      const picked = (terms[key] ?? 0) > 0;
      // A lump needs gold in the treasury: one coin is the probe.
      const error = key === 'gold' && side.gold < 1 ? coinTermError(state, side.playerId, receiver, 'gold', 1, model.peace) : null;
      gold.tokens.append(
        drawToken(row, half, 'gold', key, key === 'gold' ? 'Once' : 'A turn', picked, error, view, (on) => {
          if (on) terms[key] = key === 'gold' ? Math.max(1, Math.min(AMOUNT_START.gold, side.gold)) : AMOUNT_START.goldPerTurn;
          else delete terms[key];
        }),
      );
    }
    const other = shelfGroup('other', ' is-one');
    other.tokens.append(
      drawToken(row, half, 'other', 'openBorders', 'Open borders', terms.openBorders === true, side.openBorders.error, view, (on) => {
        if (on) terms.openBorders = true;
        else delete terms.openBorders;
      }, { titles: [half === 'give' ? 'Their armies may cross your land' : 'Your armies may cross their land'] }),
    );
    pair.append(gold.block, other.block);
    shelf.append(pair);
    placeRefusal(row, half, 'gold', gold.block);
    placeRefusal(row, half, 'other', other.block);

    if (side.luxuries.length > 0) {
      const lux = shelfGroup('luxury');
      const hidden = hiddenLuxuriesLine(side.hidden);
      if (hidden !== null) lux.block.querySelector('.dp-grp-h')!.setAttribute('title', hidden);
      for (const choice of side.luxuries) {
        const id = choice.id;
        if (id === undefined) continue;
        const titles: string[] = [];
        if (choice.copies === 1 && choice.error === null) titles.push('Your last copy');
        lux.tokens.append(
          drawToken(row, half, 'luxury', `luxury:${id}`, choice.label, (terms.luxuries ?? []).includes(id), choice.error, view, (on) => {
            const held = (terms.luxuries ?? []).filter((kept) => kept !== id);
            if (on) held.push(id);
            if (held.length > 0) terms.luxuries = held;
            else delete terms.luxuries;
          }, { id, count: choice.spare ?? choice.copies ?? null, titles }),
        );
      }
      shelf.append(lux.block);
      placeRefusal(row, half, 'luxury', lux.block);
    }

    if (side.strategics.length > 0) {
      const ores = shelfGroup('strategic');
      for (const choice of side.strategics) {
        const id = choice.id;
        if (id === undefined) continue;
        const titles: string[] = [];
        if (choice.free === 1 && choice.error === null) titles.push('The last copy free to build with');
        if (choice.unusable !== undefined) titles.push(plain(choice.unusable));
        if (choice.borrowed) titles.push(loanSentence(choice.borrowed));
        ores.tokens.append(
          drawToken(row, half, 'strategic', `strategic:${id}`, choice.label, loanedCopiesOf(terms, id) > 0, choice.error, view, (on) => {
            writeStrategicCopies(terms, id, on ? strategicStartCopies(choice.spare ?? 0) : 0);
          }, { id, count: choice.spare ?? null, titles }),
        );
      }
      shelf.append(ores.block);
      placeRefusal(row, half, 'strategic', ores.block);
    }

    // Towns change hands in a peace and nowhere else (ruling 9b), and the
    // group is always the last (the user, 2026-11-26).
    if (model.peace && side.cities.length > 0) shelf.append(drawTowns(side, terms, half, view));
    return shelf;
  }

  /** The reducer's sentence for the last refused token pressed, under its group. */
  function placeRefusal(row: DiplomacyRow, half: 'give' | 'take', kind: GoodsKind, block: HTMLElement): void {
    if (refusal === null || refusal.seatId !== row.playerId || refusal.half !== half || refusal.kind !== kind) return;
    const say = element('p', 'dp-say', refusal.text);
    say.setAttribute('role', 'status');
    block.append(say);
  }

  /**
   * The towns of one side in a peace: a list, one row a town with its size,
   * the towns taken in this war first under their own heading, then the rest,
   * each largest first, and a field to find a town by name when there are
   * many. A seat of government cannot be given and is greyed with the
   * reducer's sentence.
   */
  function drawTowns(side: DealSideModel, terms: DealTerms, half: 'give' | 'take', view: TableView): HTMLElement {
    const group = element('section', 'dp-grp is-town');
    group.append(element('h4', 'dp-grp-h', GOODS_HEADINGS.town));
    const rows: HTMLElement[] = [];
    if (side.cities.length > TOWN_FIND_FROM) {
      const field = document.createElement('input');
      field.type = 'search';
      field.className = 'dp-town-find';
      field.placeholder = COURT_WORDS.findTown;
      field.setAttribute('aria-label', COURT_WORDS.findTown);
      field.dataset.focus = `find:${half}`;
      field.value = find[half];
      // No redraw while typing: the rows are shown or hidden in place, so the
      // field keeps its cursor.
      field.addEventListener('input', () => {
        find[half] = field.value;
        for (const town of rows) town.hidden = !townMatches(town.dataset.name ?? '', field.value);
      });
      group.append(field);
    }
    const list = element('div', 'dp-town-list');
    const { taken, held } = townGroups(side.cities);
    const townRow = (choice: DealChoice): HTMLElement => {
      const cityId = choice.cityId!;
      const key = `city:${cityId}`;
      const picked = (terms.cities ?? []).includes(cityId);
      const town = button(`dp-town${picked ? ' is-on' : ''}`, '');
      town.dataset.tok = '';
      town.dataset.slowdrag = '';
      town.dataset.half = half;
      town.dataset.key = key;
      town.dataset.name = choice.label;
      town.dataset.focus = `tok:${half}:${key}`;
      town.setAttribute('aria-pressed', String(picked));
      town.append(
        element('span', 'dp-town-size', whole(choice.population ?? 0)),
        element('span', 'dp-town-name', choice.label),
        element('span', 'dp-town-on', '✓'),
      );
      town.setAttribute('aria-label', `${choice.label}, size ${whole(choice.population ?? 0)}${choice.error !== null ? `. ${plain(choice.error)}` : ''}`);
      town.title = choice.error !== null ? plain(choice.error) : `${choice.label}, size ${whole(choice.population ?? 0)}`;
      town.hidden = !townMatches(choice.label, find[half]);
      if (choice.error !== null) town.classList.add('is-capital');
      if (!view.edit || choice.error !== null) {
        town.disabled = true;
      } else {
        town.addEventListener('click', () => {
          const kept = (terms.cities ?? []).filter((id) => id !== cityId);
          if (!picked) kept.push(cityId);
          if (kept.length > 0) terms.cities = kept;
          else delete terms.cities;
          said = null;
          if (result?.kind === 'refused') result = null;
          draw();
        });
      }
      rows.push(town);
      return town;
    };
    if (taken.length > 0) {
      list.append(element('p', 'dp-town-div', COURT_WORDS.takenInWar));
      for (const choice of taken) list.append(townRow(choice));
      list.append(element('p', 'dp-town-div', COURT_WORDS.heldBefore));
    }
    for (const choice of held) list.append(townRow(choice));
    group.append(list);
    return group;
  }

  /** What a side received under the agreed paper, under its portrait. */
  function drawGot(state: GameState, terms: DealTerms): HTMLElement | null {
    const items = termItems(state, terms);
    if (items.length === 0) return null;
    const got = element('div', 'dp-got');
    got.append(element('p', 'dp-got-h', COURT_WORDS.received));
    const list = element('div', 'dp-got-list');
    for (const item of items) list.append(drawChip(state, item, terms, 'take', false));
    got.append(list);
    return got;
  }

  /**
   * The foot of the leader's column: Declare war, a large plain button, with
   * the game's own confirm card; at war, the turn the war began in its place.
   */
  function drawSideFoot(row: DiplomacyRow): HTMLElement {
    const foot = element('div', 'dp-side-foot');
    if (row.relation === 'war') {
      const note = element('p', 'dp-war-note');
      note.append(courtMarkNode('war', 'dp-war-mark'), row.status);
      foot.append(note);
      return foot;
    }
    const asked = pactProposal(options.getState(), row.playerId, options.getPlayerId())?.ask;
    const pact = button('dp-pact-btn', asked === undefined ? COURT_WORDS.pact : `They ask for ${pactAskWords(asked)}`);
    pact.dataset.focus = 'pact';
    pact.title = `Friendship and alliances with the ${row.people}`;
    pact.addEventListener('click', () => options.openPact(row.playerId));
    foot.append(pact);
    const declare = button('dp-war-btn', '');
    declare.dataset.focus = 'declare';
    declare.append(courtMarkNode('war', 'dp-war-mark'), COURT_WORDS.declare);
    if (row.declareError !== null) {
      declare.disabled = true;
      declare.title = plain(row.declareError);
    } else {
      declare.title = `Open a war with the ${row.people}`;
      declare.addEventListener('click', () => {
        options.askConfirm(declareConfirm(row.people), () => {
          options.declareWar(row.playerId);
          forgetTalk();
          clearDraft(row.playerId);
          draw();
        });
      });
    }
    foot.append(declare);
    return foot;
  }

  /** Empties a court's draft: after a war is declared, the exchange no longer applies. */
  function clearDraft(playerId: number): void {
    drafts.set(playerId, { give: {}, take: {} });
  }

  // --- the paper ----------------------------------------------------------------

  /**
   * One good on the paper: its mark, its name and its figure. On your own
   * paper it has a × that takes it back, and a stepper for copies and gold;
   * on their offer it is plain.
   */
  function drawChip(state: GameState, item: TermItem, terms: DealTerms, half: 'give' | 'take', editable: boolean): HTMLElement {
    const kind = termKind(item.key);
    const chip = element('span', `dp-chip is-${kind}`);
    chip.dataset.half = half;
    chip.dataset.key = item.key;
    if (editable) chip.dataset.chip = '';
    const disc = element('span', 'dp-chip-d');
    chip.append(disc);
    const removeButton = (): void => {
      if (!editable) return;
      const take = button('dp-chip-x', '×');
      take.dataset.remove = '';
      take.dataset.nodrag = '';
      take.dataset.focus = `x:${half}:${item.key}`;
      take.setAttribute('aria-label', `Take ${item.text} off the paper`);
      take.addEventListener('click', () => {
        removeTerm(terms, item.key);
        said = null;
        if (result?.kind === 'refused') result = null;
        draw();
      });
      chip.append(take);
    };
    if (kind === 'gold') {
      const key = item.key as 'gold' | 'goldPerTurn';
      disc.append(coinNode('is-chip'));
      const value = terms[key] ?? 0;
      if (editable) chip.append(goldStepper(state, terms, half, key, chip));
      else chip.append(element('span', 'dp-chip-n', whole(value)));
      chip.append(element('small', 'dp-chip-unit', key === 'gold' ? COURT_WORDS.once : COURT_WORDS.aTurn));
      removeButton();
      return chip;
    }
    if (kind === 'other') {
      disc.append(courtMarkNode('arrow', 'dp-chip-mark'));
      chip.append(element('span', 'dp-chip-name', 'Open borders'));
      removeButton();
      return chip;
    }
    if (kind === 'town') {
      const cityId = Number(item.key.slice('city:'.length));
      const city = state.cities.find((town) => town.id === cityId);
      disc.textContent = city === undefined ? '' : whole(city.population);
      chip.append(element('span', 'dp-chip-name', item.text));
      removeButton();
      return chip;
    }
    const id = item.key.slice(item.key.indexOf(':') + 1) as ResourceId;
    disc.append(resourceMarkNode(id));
    chip.append(element('span', 'dp-chip-name', resourceDef(id).name));
    if (kind === 'strategic') {
      const copies = loanedCopiesOf(terms, id);
      if (editable) chip.append(copiesStepper(terms, half, id, copies));
      else chip.append(element('span', 'dp-chip-n', whole(copies)));
    }
    removeButton();
    return chip;
  }

  /**
   * The stepper of a strategic row on your paper: from one copy to the copies
   * the side can lend (`stepStrategicCopies`), with named buttons.
   */
  function copiesStepper(terms: DealTerms, half: 'give' | 'take', id: ResourceId, copies: number): HTMLElement {
    const side = liveModel === null ? null : half === 'give' ? liveModel.yours : liveModel.theirs;
    const spare = side?.strategics.find((choice) => choice.id === id)?.spare ?? copies;
    const word = resourceDef(id).name.toLowerCase();
    const step = element('span', 'dp-step');
    step.dataset.nodrag = '';
    step.setAttribute('role', 'group');
    step.setAttribute('aria-label', `Copies of ${word} on the paper`);
    const less = button('dp-step-b', '−');
    less.setAttribute('aria-label', `Fewer copies of ${word}`);
    less.dataset.focus = `less:${half}:strategic:${id}`;
    less.disabled = copies <= 1;
    less.addEventListener('click', () => {
      writeStrategicCopies(terms, id, stepStrategicCopies(loanedCopiesOf(terms, id), -1, spare));
      said = null;
      draw();
    });
    const more = button('dp-step-b', '+');
    more.setAttribute('aria-label', `More copies of ${word}`);
    more.dataset.focus = `more:${half}:strategic:${id}`;
    more.disabled = copies >= spare;
    more.addEventListener('click', () => {
      writeStrategicCopies(terms, id, stepStrategicCopies(loanedCopiesOf(terms, id), 1, spare));
      said = null;
      draw();
    });
    step.append(less, element('span', 'dp-step-n', whole(copies)), more);
    return step;
  }

  /**
   * The stepper of a gold row on your paper: a typed figure between − and +.
   * Typing does not redraw the sheet (a field rebuilt under the cursor loses
   * its place): the row's refusal mark and the controls under the paper are
   * repainted instead (`repaintLive`).
   */
  function goldStepper(state: GameState, terms: DealTerms, half: 'give' | 'take', key: 'gold' | 'goldPerTurn', chip: HTMLElement): HTMLElement {
    const seat = options.getPlayerId();
    const target = selectedId ?? -1;
    const giver = half === 'give' ? seat : target;
    const receiver = half === 'give' ? target : seat;
    const war = warBetween(state, seat, target) !== undefined;
    const label = key === 'gold' ? 'Gold paid once' : 'Gold paid each turn';
    const mark = (amount: number): void => {
      const error = amount > 0 ? coinTermError(options.getState(), giver, receiver, key, amount, war) : null;
      chip.classList.toggle('is-refused', error !== null);
      chip.title = error === null ? '' : plain(error);
    };
    const write = (amount: number): void => {
      if (amount > 0) terms[key] = amount;
      else delete terms[key];
    };
    const step = element('span', 'dp-step');
    step.dataset.nodrag = '';
    step.setAttribute('role', 'group');
    step.setAttribute('aria-label', label);
    const less = button('dp-step-b', '−');
    less.setAttribute('aria-label', `Less ${label.toLowerCase()}`);
    less.dataset.focus = `less:${half}:${key}`;
    less.disabled = (terms[key] ?? 0) <= 1;
    less.addEventListener('click', () => {
      write(Math.max(1, (terms[key] ?? 0) - AMOUNT_STEP[key]));
      said = null;
      draw();
    });
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '1';
    input.step = '1';
    input.inputMode = 'numeric';
    input.value = String(terms[key] ?? '');
    input.className = 'dp-step-in';
    input.dataset.focus = `amount:${half}:${key}`;
    input.setAttribute('aria-label', label);
    input.addEventListener('input', () => {
      const amount = readAmount(input.value);
      write(amount);
      mark(amount);
      less.disabled = amount <= 1;
      said = null;
      repaintLive();
    });
    const more = button('dp-step-b', '+');
    more.setAttribute('aria-label', `More ${label.toLowerCase()}`);
    more.dataset.focus = `more:${half}:${key}`;
    more.addEventListener('click', () => {
      write((terms[key] ?? 0) + AMOUNT_STEP[key]);
      said = null;
      draw();
    });
    step.append(less, input, more);
    mark(terms[key] ?? 0);
    return step;
  }

  /**
   * The paper: the title, how long it runs, the stamp of a result, the
   * leader's words, "You give" and their side, the goods in rows by kind, and
   * the one plain line. A long deal scrolls inside the paper, and the
   * controls under it stay in view.
   */
  function drawPaper(
    state: GameState,
    row: DiplomacyRow,
    model: DealPanelModel,
    view: TableView,
    shown: DealDraft,
    offer: OfferPaper | null,
    standing: number | null,
  ): HTMLElement {
    const seat = options.getPlayerId();
    const mine = result !== null && result.seatId === row.playerId ? result : null;
    const theirsOpen = offer !== null && mine === null;
    const peace = mine?.peace ?? (offer === 'peace' || model.peace);
    const editable = view.edit && !theirsOpen;
    let title: string;
    if (mine?.theirs === true || theirsOpen) title = peace ? `${row.name} offers peace` : `${row.name} offers`;
    else title = peace ? `Peace with ${row.name}` : `You propose to ${row.name}`;

    const paper = element('article', 'dp-paper');
    paper.dataset.paper = '';
    paper.setAttribute('aria-label', title);
    if (mine !== null) paper.dataset.result = mine.kind;
    if (considering === row.playerId) paper.classList.add('is-thinking');

    const top = element('div', 'dp-paper-top');
    top.append(element('h3', 'dp-paper-title', title));
    if (mine !== null) {
      const stamp = element(
        'span',
        'dp-stamp',
        mine.kind === 'agreed' ? COURT_WORDS.agreed : mine.kind === 'denied' ? COURT_WORDS.deniedStamp : COURT_WORDS.refused,
      );
      stamp.setAttribute('role', 'status');
      top.append(stamp);
    }
    // How long the paper runs. The turns an offer of theirs still waits for an
    // answer are not printed (the user, 2026-11-26); the rule still ends it.
    const runs = paperRunsLine(peace, shown.give, shown.take);
    if (runs !== null) top.append(element('p', 'dp-paper-sub', runs));
    paper.append(top);

    // The leader's words: once, on the paper, and nowhere else.
    let quote: string | null = null;
    if (considering === row.playerId) quote = COURT_WORDS.thinking;
    else if (mine !== null) quote = mine.quote;
    else if (theirsOpen) quote = offer === 'peace' ? COURT_WORDS.peaceOfferQuote : COURT_WORDS.offerQuote;
    else if (said !== null && said.seatId === row.playerId) quote = said.quote;
    if (quote !== null) paper.append(element('p', 'dp-paper-say', `“${quote}”`));

    const heads = element('div', 'dp-paper-heads');
    const swatch = (id: number): HTMLElement => {
      const sw = element('i', 'dp-sw');
      sw.style.setProperty('--sw', seatInks(playerById(state, id)).primary);
      return sw;
    };
    const youHead = element('span', 'dp-paper-head');
    youHead.append(swatch(seat), COURT_WORDS.youGive);
    const themHead = element('span', 'dp-paper-head');
    themHead.append(swatch(row.playerId), `${row.name} gives`);
    heads.append(youHead, themHead);
    paper.append(heads);

    const scroll = element('div', 'dp-paper-scroll');
    scroll.dataset.scroll = 'paper';
    const rows = element('div', 'dp-paper-rows');
    const groups = paperGroups(state, shown.give, shown.take);
    if (groups.length === 0) {
      rows.append(element('p', 'dp-paper-empty', peace ? COURT_WORDS.emptyPeace : COURT_WORDS.emptyExchange));
    }
    for (const group of groups) {
      rows.append(element('p', 'dp-kind', group.label));
      for (const half of ['give', 'take'] as const) {
        const cell = element('div', 'dp-cell');
        cell.dataset.half = half;
        const items = group[half];
        if (items.length === 0) cell.append(element('span', 'dp-cell-none', COURT_WORDS.nothing));
        for (const item of items) cell.append(drawChip(state, item, shown[half], half, editable));
        rows.append(cell);
      }
    }
    scroll.append(rows);
    paper.append(scroll);

    // The one plain line.
    const foot = paperFoot(row, model, mine, standing);
    if (foot !== null) paper.append(foot);
    return paper;
  }

  /**
   * The line under the paper: the result's one line, or, while your own paper
   * waits on a person's answer, that it stands. Nothing else: the sentence
   * under their offer and the warnings under your proposal were taken off
   * (the user, 2026-11-26). A paper the reducer would refuse is greyed at
   * Propose, with the reducer's own sentence on it (`drawActs`).
   */
  function paperFoot(row: DiplomacyRow, model: DealPanelModel, mine: PaperResult | null, standing: number | null): HTMLElement | null {
    const foot = element('p', 'dp-paper-foot');
    foot.setAttribute('role', 'status');
    foot.setAttribute('aria-live', 'polite');
    if (mine !== null) {
      if (mine.kind !== 'agreed') foot.classList.add('is-soft');
      return writeWords(foot, mine.line);
    }
    if (standing !== null || (model.peace && row.weOffered)) {
      foot.classList.add('is-soft');
      foot.textContent = COURT_WORDS.yourOfferStands;
      return foot;
    }
    return null;
  }

  // --- the controls under the paper -----------------------------------------------

  /**
   * The controls under the paper, by state:
   *
   * - their offer: Accept and Deny, the two largest controls (keys A and D),
   *   and "Change the terms" as a quiet link under Deny;
   * - after an answer: "Make a proposal" (or "New proposal"), and "See deals
   *   in force" after an agreement;
   * - your paper: Propose (key P), "What would make this work?" and Clear;
   * - your paper waiting on a person's answer: "Withdraw your offer".
   */
  function drawActs(
    state: GameState,
    row: DiplomacyRow,
    model: DealPanelModel,
    view: TableView,
    shown: DealDraft,
    offer: OfferPaper | null,
    standing: number | null,
  ): HTMLElement {
    const acts = element('div', 'dp-acts');
    const mine = result !== null && result.seatId === row.playerId ? result : null;

    if (offer !== null && mine === null) {
      const accept = button('dp-act is-yes', '');
      accept.dataset.focus = 'offer-accept';
      accept.setAttribute('aria-keyshortcuts', 'A');
      accept.append(COURT_WORDS.accept, element('span', 'dp-kbd', 'A'));
      const acceptError = offer === 'peace' ? row.peaceError : model.proposals.find((paper) => paper.id === offer)?.acceptError ?? null;
      if (acceptError !== null) {
        accept.disabled = true;
        accept.title = plain(acceptError);
      } else {
        accept.title = offer === 'peace' ? 'Sign their terms. The war ends now.' : 'Accept their offer';
        accept.addEventListener('click', () => acceptOffer(state, row, offer, shown));
      }
      const deny = button('dp-act', '');
      deny.dataset.focus = 'offer-deny';
      deny.setAttribute('aria-keyshortcuts', 'D');
      deny.append(COURT_WORDS.deny, element('span', 'dp-kbd', 'D'));
      const denyError = offer === 'peace' ? (model.peacePaper?.declineError ?? null) : null;
      if (denyError !== null) {
        deny.disabled = true;
        deny.title = plain(denyError);
      } else {
        deny.title = 'Refuse their offer. Nothing changes hands.';
        deny.addEventListener('click', () => denyOffer(row, offer, shown));
      }
      const denyColumn = element('div', 'dp-act-col');
      const change = button('dp-quiet', COURT_WORDS.change);
      change.dataset.focus = 'offer-change';
      change.title = 'Deny their offer and copy its terms to your own paper, to change and propose';
      if (denyError !== null) change.disabled = true;
      else change.addEventListener('click', () => changeTerms(row, offer, shown));
      denyColumn.append(deny, change);
      acts.classList.add('is-answer');
      acts.append(accept, denyColumn);
      return acts;
    }

    if (mine !== null && mine.kind !== 'refused') {
      const fresh = button('dp-act is-send is-mid', mine.theirs ? COURT_WORDS.makeProposal : COURT_WORDS.newProposal);
      fresh.dataset.focus = 'after-fresh';
      fresh.addEventListener('click', () => {
        result = null;
        said = null;
        focusAfter = 'send';
        draw();
      });
      acts.append(fresh);
      if (mine.kind === 'agreed') {
        const see = button('dp-quiet', COURT_WORDS.seeDeals);
        see.dataset.focus = 'after-deals';
        see.setAttribute('aria-controls', 'diplomacy-deals');
        see.addEventListener('click', () => {
          sidePanel = 'deals';
          focusAfter = 'deals-return';
          draw();
        });
        acts.append(see);
      }
      return acts;
    }

    if (standing !== null) {
      const take = button('dp-quiet', COURT_WORDS.withdraw);
      take.dataset.focus = 'withdraw';
      const error = model.proposals.find((paper) => paper.id === standing)?.withdrawError ?? null;
      if (error !== null) {
        take.disabled = true;
        take.title = plain(error);
      } else {
        take.addEventListener('click', () => {
          options.withdrawDeal(standing);
          draw();
        });
      }
      acts.append(take);
      return acts;
    }

    const empty = termsAreEmpty(shown.give) && termsAreEmpty(shown.take);
    const refused = empty ? null : draftError(state, options.getPlayerId(), row.playerId, shown, model.peace);
    const send = button('dp-act is-send', '');
    send.dataset.focus = 'send';
    send.setAttribute('aria-keyshortcuts', 'P');
    send.append(dealButtonLabel(model), element('span', 'dp-kbd', 'P'));
    if (model.blocked !== null) {
      send.disabled = true;
      send.title = plain(model.blocked);
    } else if (considering === row.playerId || !view.edit) {
      send.disabled = true;
      send.title = 'Waiting for their answer';
    } else if (empty && !model.peace) {
      send.disabled = true;
      send.title = 'Put something on the paper first';
    } else if (refused !== null) {
      send.disabled = true;
      send.title = plain(refused);
    } else {
      send.title = model.peace
        ? 'Propose these terms of peace. New terms take back any signature already on the old ones.'
        : 'Propose this deal';
      send.addEventListener('click', () => propose(row, model, shown));
    }
    acts.append(send);

    const ask = button('dp-quiet', COURT_WORDS.ask);
    ask.dataset.focus = 'ask';
    if (model.blocked !== null || options.askCounter === undefined) {
      ask.disabled = true;
      if (model.blocked !== null) ask.title = plain(model.blocked);
    } else if (empty && !model.peace) {
      ask.disabled = true;
      ask.title = 'Put something on the paper first';
    } else if (considering === row.playerId) {
      ask.disabled = true;
    } else {
      ask.title = `Ask the ${row.people} what would make this paper work`;
      ask.addEventListener('click', () => askCounterFor(row, model, shown));
    }
    acts.append(ask);

    const clear = button('dp-quiet', COURT_WORDS.clear);
    clear.dataset.focus = 'clear';
    clear.disabled = empty;
    clear.addEventListener('click', () => {
      drafts.set(row.playerId, { give: {}, take: {} });
      said = null;
      result = null;
      draw();
    });
    acts.append(clear);
    if (model.peace && row.weOffered) {
      const take = button('dp-quiet', COURT_WORDS.withdraw);
      take.dataset.focus = 'withdraw';
      if (row.peaceError !== null) {
        take.disabled = true;
        take.title = plain(row.peaceError);
      } else {
        take.addEventListener('click', () => {
          options.offerPeace(row.playerId, false);
          draw();
        });
      }
      acts.append(take);
    }
    return acts;
  }

  // --- the verbs: every write is a command, handed out through `options` ----------

  /** Your side of an offer of theirs, from the register (`give` is what you hand over). */
  function offerDraft(state: GameState, row: DiplomacyRow, which: OfferPaper): DealDraft | null {
    const seat = options.getPlayerId();
    if (which === 'peace') {
      const standing = peaceTermsOn(state, seat, row.playerId);
      if (standing === null) return { give: {}, take: {} };
      return {
        give: copyTerms(sideOfPeace(standing, seat, row.playerId)),
        take: copyTerms(sideOfPeace(standing, row.playerId, seat)),
      };
    }
    const raw = state.dealProposals.find((paper) => paper.id === which && paper.by === row.playerId && paper.to === seat);
    return raw ? { give: copyTerms(raw.take), take: copyTerms(raw.give) } : null;
  }

  /** Accept their offer: their bargain, or their peace. The result goes on the paper. */
  function acceptOffer(state: GameState, row: DiplomacyRow, which: OfferPaper, shown: DealDraft): void {
    const terms = { give: copyTerms(shown.give), take: copyTerms(shown.take) };
    const seat = options.getPlayerId();
    if (which === 'peace') {
      options.offerPeace(row.playerId, true);
      if (warBetween(options.getState(), seat, row.playerId) !== undefined) {
        draw();
        return;
      }
    } else {
      options.answerDeal(which, true);
      if (options.getState().dealProposals.some((paper) => paper.id === which)) {
        draw();
        return;
      }
    }
    result = {
      seatId: row.playerId,
      kind: 'agreed',
      theirs: true,
      terms,
      peace: which === 'peace',
      quote: null,
      line: agreedSentence(state, row.name, terms, which === 'peace'),
    };
    fly = true;
    focusAfter = 'after-fresh';
    draw();
  }

  /** Sends the answer no to their offer. `true` when it left the table. */
  function sendDeny(row: DiplomacyRow, which: OfferPaper): boolean {
    if (which === 'peace') {
      options.declinePeace(row.playerId);
      return !hasPeaceOffer(options.getState(), row.playerId, options.getPlayerId());
    }
    options.answerDeal(which, false);
    return !options.getState().dealProposals.some((paper) => paper.id === which);
  }

  /** Deny their offer. Nothing changes hands, and the paper says so. */
  function denyOffer(row: DiplomacyRow, which: OfferPaper, shown: DealDraft): void {
    const terms = { give: copyTerms(shown.give), take: copyTerms(shown.take) };
    if (sendDeny(row, which)) {
      result = {
        seatId: row.playerId,
        kind: 'denied',
        theirs: true,
        terms,
        peace: which === 'peace',
        quote: null,
        line: [{ text: COURT_WORDS.deniedLine }],
      };
      focusAfter = 'after-fresh';
    }
    draw();
  }

  /**
   * "Change the terms": you answer their offer with no, and its terms become
   * your own paper, to change and propose. A proposal comes only after an
   * answer (the ruling of 2026-11-25), so the offer is denied first.
   */
  function changeTerms(row: DiplomacyRow, which: OfferPaper, shown: DealDraft): void {
    const terms = { give: copyTerms(shown.give), take: copyTerms(shown.take) };
    if (sendDeny(row, which)) {
      drafts.set(row.playerId, terms);
      result = null;
      said = null;
      focusAfter = 'send';
    }
    draw();
  }

  /**
   * Propose: the exchange, or at war the peace with its terms. Then the paper
   * is put to the empire it was sent to, and their answer comes back on the
   * paper (§12).
   */
  function propose(row: DiplomacyRow, model: DealPanelModel, shown: DealDraft): void {
    const seat = options.getPlayerId();
    const terms = { give: copyTerms(shown.give), take: copyTerms(shown.take) };
    result = null;
    said = null;
    if (model.peace) {
      options.offerPeace(row.playerId, true, { give: shown.give, take: shown.take });
      if (hasPeaceOffer(options.getState(), seat, row.playerId)) askAudienceFor(row, terms, true);
    } else {
      const prior = new Set(options.getState().dealProposals.map((paper) => paper.id));
      options.proposeDeal(row.playerId, shown.give, shown.take);
      const landed = options.getState().dealProposals.find(
        (paper) => paper.by === seat && paper.to === row.playerId && !prior.has(paper.id),
      );
      if (landed !== undefined) askAudienceFor(row, terms, false, landed.id);
    }
    draw();
  }

  /**
   * Puts the paper just sent to the empire it was sent to. A luxury they hold
   * one copy of, or a strategic row that asks for every copy they can lend,
   * is the copy a refusal is most likely about, and the leader names it.
   */
  function askAudienceFor(row: DiplomacyRow, terms: DealDraft, peace: boolean, dealId?: number): void {
    considering = null;
    audiencesAsked += 1;
    const ask = options.askAudience;
    if (ask === undefined) return;
    const state = options.getState();
    const lastCopy = peace
      ? undefined
      : (terms.take.luxuries ?? []).find((id) => resourceCopies(state, row.playerId, id) === 1) ??
        (terms.take.strategics ?? []).find((loan) => lendableCopies(state, row.playerId, loan.id) <= loan.copies)?.id;
    const reply = peace ? ask(row.playerId) : ask(row.playerId, dealId);
    const settle = (answer: EnvoyAnswer | null): void => {
      if (answer === null) return;
      const dressed: EnvoyAnswer = { ...answer, peace, ...(lastCopy === undefined ? {} : { lastCopy: resourceDef(lastCopy).name }) };
      const words = audienceCopy(dressed);
      if (answer.accepted) {
        result = {
          seatId: row.playerId,
          kind: 'agreed',
          theirs: false,
          terms,
          peace,
          quote: words.quote,
          line: agreedSentence(options.getState(), row.name, terms, peace),
        };
        drafts.set(row.playerId, { give: {}, take: {} });
        fly = true;
        focusAfter = 'after-fresh';
      } else {
        result = { seatId: row.playerId, kind: 'refused', theirs: false, terms, peace, quote: words.quote, line: [{ text: words.detail }] };
      }
    };
    if (!(reply instanceof Promise)) {
      settle(reply);
      return;
    }
    const asked = audiencesAsked;
    considering = row.playerId;
    void reply.then((answer) => {
      if (asked !== audiencesAsked) return;
      considering = null;
      settle(answer);
      if (shell.isOpen) draw();
    });
  }

  /**
   * "What would make this work?": a pure read of the bot's own valuation. The
   * terms it would sign are written onto your paper, and the leader says so
   * on the paper. A paper that asks for nothing asks what they would give for
   * it (`counterTerms` reads the question off the paper).
   */
  function askCounterFor(row: DiplomacyRow, model: DealPanelModel, shown: DealDraft): void {
    const ask = options.askCounter;
    if (ask === undefined) return;
    const answer = ask(row.playerId, shown.give, shown.take);
    result = null;
    if (answer === null) {
      draw();
      return;
    }
    if (answer.terms !== null) {
      drafts.set(row.playerId, { give: copyTerms(answer.terms.give), take: copyTerms(answer.terms.take) });
      said = { seatId: row.playerId, quote: COURT_WORDS.counterYes };
    } else {
      said = {
        seatId: row.playerId,
        quote: answer.refusal !== null ? plain(answer.refusal) : model.peace ? COURT_WORDS.counterNoPeace : COURT_WORDS.counterNo,
      };
    }
    draw();
  }

  // --- the table ------------------------------------------------------------------

  function drawTable(
    state: GameState,
    row: DiplomacyRow,
    model: DealPanelModel,
    view: TableView,
    shown: DealDraft,
    offer: OfferPaper | null,
    standing: number | null,
  ): HTMLElement {
    const table = element('section', 'dp-table');
    table.dataset.ground = view.ground;
    table.dataset.table = '';
    table.setAttribute('aria-label', `The table with the ${row.people}`);
    const top = element('div', 'dp-table-top');
    const ribbon = element('p', 'dp-ribbon');
    if (view.ribbonMark !== null) ribbon.append(courtMarkNode(view.ribbonMark, 'dp-ribbon-mark'));
    ribbon.append(view.ribbon);
    top.append(ribbon);
    if (view.ground === 'offer') top.append(ribbonEdge());
    const mid = element('div', 'dp-mid');
    mid.append(drawPaper(state, row, model, view, shown, offer, standing));
    mid.append(drawActs(state, row, model, view, shown, offer, standing));
    table.append(top, mid);
    if (view.ground === 'offer') {
      const foot = element('div', 'dp-table-foot');
      foot.append(ribbonEdge());
      table.append(foot);
    }
    return table;
  }

  /** The gilt edge of the offer's ribbon, with its stars, moons and suns (`plateRibbon.css`). */
  function ribbonEdge(): HTMLElement {
    const edge = element('i', 'dp-edge plate-ribbon-edge');
    edge.setAttribute('aria-hidden', 'true');
    edge.style.setProperty('--plate-star', `url("${orderFaceMarkUri('star')}")`);
    edge.style.setProperty('--plate-sun', `url("${orderFaceMarkUri('sun')}")`);
    edge.style.setProperty('--plate-moon', `url("${orderFaceMarkUri('moon')}")`);
    return edge;
  }

  // --- Deals in force ----------------------------------------------------------------

  /** One deal's goods, one way, as chips without controls. */
  function flowChips(state: GameState, terms: DealTerms): HTMLElement {
    const line = element('span', 'dp-flow');
    const items = termItems(state, terms);
    if (items.length === 0) line.append(element('span', 'dp-cell-none', COURT_WORDS.nothing));
    for (const item of items) line.append(drawChip(state, item, terms, 'take', false));
    return line;
  }

  /**
   * **Deals in force**: the accepted deals only, with every court, each with
   * what flows each way and the turns left. One large button at the bottom
   * right goes back to the offers (the user, 2026-11-26: no second exit
   * beside the close button).
   */
  function drawDeals(state: GameState, seat: number): HTMLElement {
    const panel = element('aside', 'dp-deals');
    panel.id = 'diplomacy-deals';
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', COURT_WORDS.dealsInForce);
    const head = element('h3', 'dp-deals-h', COURT_WORDS.dealsInForce);
    head.title = dealFootSentence();
    panel.append(head);
    const list = element('div', 'dp-deals-list');
    list.dataset.scroll = 'deals';
    const deals = dealsInForce(state, seat);
    if (deals.length === 0) list.append(element('p', 'dp-deals-none', COURT_WORDS.noDeals));
    for (const deal of deals) {
      const deed = element('article', `dp-deed${deal.fresh ? ' is-new' : ''}`);
      deed.setAttribute('aria-label', `${deal.name} of the ${deal.people}, ${whole(deal.turnsLeft)} ${COURT_WORDS.turnsLeft}`);
      deed.append(courtFace(state, deal.playerId));
      deed.append(element('span', 'dp-deed-name', `${deal.name} of the ${deal.people}`));
      const turns = element('span', 'dp-deed-turns');
      turns.append(element('b', 'dp-fig', whole(deal.turnsLeft)), element('small', '', COURT_WORDS.turnsLeft));
      deed.append(turns);
      const flows = element('span', 'dp-deed-flow');
      const giveLine = element('span', 'dp-deed-line');
      giveLine.append(element('em', '', COURT_WORDS.youGive), flowChips(state, deal.give));
      const getLine = element('span', 'dp-deed-line');
      getLine.append(element('em', '', COURT_WORDS.youGet), flowChips(state, deal.take));
      flows.append(giveLine, getLine);
      deed.append(flows);
      const bar = element('span', 'dp-deed-bar');
      const fill = element('i', '');
      fill.style.width = `${Math.min(100, (100 * deal.turnsLeft) / RULES.war.dealTurns).toFixed(1)}%`;
      bar.append(fill);
      deed.append(bar);
      list.append(deed);
    }
    panel.append(list);
    const foot = element('div', 'dp-deals-foot');
    const back = button('dp-act is-send', COURT_WORDS.returnToOffers);
    back.dataset.focus = 'deals-return';
    back.addEventListener('click', closePanel);
    foot.append(back);
    panel.append(foot);
    return panel;
  }

  /**
   * Every independent town this seat has met, one row each: its patron, this
   * seat's envoys and the quest. A press opens the town's own sheet.
   */
  function drawIndependents(state: GameState, seat: number): HTMLElement {
    const panel = element('aside', 'dp-deals');
    panel.id = 'diplomacy-towns';
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', COURT_WORDS.towns);
    panel.append(element('h3', 'dp-deals-h', COURT_WORDS.towns));
    const list = element('div', 'dp-deals-list');
    list.dataset.scroll = 'towns';
    for (const town of metTowns(state, seat)) {
      const row = button('dp-deed dp-town-row', '');
      row.dataset.focus = `town:${town.cityId}`;
      row.append(element('span', 'dp-deed-name', town.name));
      const envoys = element('span', 'dp-deed-turns');
      envoys.append(
        element('b', 'dp-fig', whole(town.envoys)),
        element('small', '', town.envoys === 1 ? 'envoy' : 'envoys'),
      );
      row.append(envoys);
      const lines = element('span', 'dp-deed-flow');
      lines.append(
        element('span', 'dp-town-line', town.peaceTurn === null ? town.patronLine : 'You are at war.'),
        element('span', 'dp-town-line', town.quest),
      );
      row.append(lines);
      row.addEventListener('click', () => options.openTown(town.cityId));
      list.append(row);
    }
    panel.append(list);
    const foot = element('div', 'dp-deals-foot');
    const back = button('dp-act is-send', COURT_WORDS.returnToOffers);
    back.dataset.focus = 'deals-return';
    back.addEventListener('click', closePanel);
    foot.append(back);
    panel.append(foot);
    return panel;
  }

  /** One line of a court's relations: the label, then each other empire as a shield and a name. */
  function tieLine(state: GameState, seat: number, label: string, ties: readonly RelationTie[], kind: string): HTMLElement | null {
    if (ties.length === 0) return null;
    const line = element('span', 'dp-deed-line');
    const list = element('span', 'dp-ties');
    for (const tie of ties) {
      const chip = element('span', `dp-tie is-${kind}`);
      chip.append(
        courtSeal(state, tie.playerId, 'small'),
        element('b', '', tie.playerId === seat ? COURT_WORDS.you : shortName(seatName(state, tie.playerId))),
      );
      if (tie.note !== '') chip.append(element('span', 'dp-tie-note', tie.note));
      list.append(chip);
    }
    line.append(element('em', '', label), list);
    return line;
  }

  /**
   * How the other empires stand with each other (`courtRelations`), one row for
   * each court this seat has met. A press puts that court on the table.
   */
  function drawRelations(state: GameState, seat: number): HTMLElement {
    const panel = element('aside', 'dp-deals');
    panel.id = 'diplomacy-relations';
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', COURT_WORDS.relations);
    panel.append(element('h3', 'dp-deals-h', COURT_WORDS.relations));
    const list = element('div', 'dp-deals-list');
    list.dataset.scroll = 'relations';
    const rows = courtRelations(state, seat);
    if (rows.length === 0) list.append(element('p', 'dp-deals-none', COURT_WORDS.unmetAll));
    for (const row of rows) list.append(relationsRow(state, seat, row));
    panel.append(list);
    const foot = element('div', 'dp-deals-foot');
    const back = button('dp-act is-send', COURT_WORDS.returnToOffers);
    back.dataset.focus = 'deals-return';
    back.addEventListener('click', closePanel);
    foot.append(back);
    panel.append(foot);
    return panel;
  }

  function relationsRow(state: GameState, seat: number, row: CourtRelations): HTMLElement {
    const node = button('dp-deed dp-relations-row', '');
    node.dataset.focus = `relations:${row.playerId}`;
    node.append(
      courtFace(state, row.playerId),
      element('span', 'dp-deed-name', `${shortName(seatName(state, row.playerId))} of the ${row.people}`),
    );
    const lines = [
      tieLine(state, seat, COURT_WORDS.atWar, row.wars, 'war'),
      tieLine(state, seat, COURT_WORDS.allies, row.allies, 'ally'),
      tieLine(state, seat, COURT_WORDS.friends, row.friends, 'friend'),
      tieLine(state, seat, COURT_WORDS.truces, row.truces, 'truce'),
    ].filter((line) => line !== null);
    const flow = element('span', 'dp-deed-flow');
    if (lines.length === 0) flow.append(element('span', 'dp-tie-note', COURT_WORDS.noTies));
    flow.append(...lines);
    if (row.joins !== null) flow.append(element('span', 'dp-tie-joins', row.joins));
    node.append(flow);
    node.addEventListener('click', () => choose(row.playerId));
    return node;
  }

  function drawSidePanel(state: GameState, seat: number, which: 'deals' | 'towns' | 'relations'): HTMLElement {
    if (which === 'deals') return drawDeals(state, seat);
    return which === 'towns' ? drawIndependents(state, seat) : drawRelations(state, seat);
  }

  // --- drawing the whole sheet ----------------------------------------------------------

  function draw(): void {
    // The shell never paints a sheet that is down (`refresh` guards, `open`
    // shows first), and every gesture below only exists while it is up.
    const state = options.getState();
    const seat = options.getPlayerId();
    if (draftGame !== state || draftSeat !== seat) {
      drafts.clear();
      forgetTalk();
      considering = null;
      audiencesAsked += 1;
      selectedId = null;
      sidePanel = null;
      draftGame = state;
      draftSeat = seat;
    }
    // The focus and the scrolled lists are kept by key across the redraw.
    const active = document.activeElement;
    const focusKey =
      focusAfter ?? (active instanceof HTMLElement && body.contains(active) ? (active.dataset.focus ?? null) : null);
    focusAfter = null;
    const scrolls = new Map<string, number>();
    for (const node of body.querySelectorAll<HTMLElement>('[data-scroll]')) {
      scrolls.set(node.dataset.scroll ?? '', node.scrollTop);
    }
    body.replaceChildren();
    paintHead(state, seat);

    const strip = courtStrip(state, seat);
    const chosen = chosenCourt(strip, selectedId);
    if (chosen?.playerId !== selectedId) {
      result = null;
      said = null;
    }
    selectedId = chosen?.playerId ?? null;
    if (result !== null && result.seatId !== selectedId) result = null;

    const room = element('div', 'dp-room');
    if (chosen === null) {
      room.dataset.mode = 'empty';
      const empty = element('section', 'dp-empty');
      const note = element('div', 'dp-note');
      const alone = diplomacyRows(state, seat).length === 0;
      note.append(element('h3', '', alone ? COURT_WORDS.nobody : COURT_WORDS.unmet));
      if (!alone) note.append(element('p', '', COURT_WORDS.meetHint));
      empty.append(note);
      room.append(empty);
      body.append(room);
      if (sidePanel !== null) body.append(drawSidePanel(state, seat, sidePanel));
      restore(scrolls, focusKey);
      return;
    }

    const model = dealPanel(state, seat, chosen.playerId);
    liveModel = model;
    const draftNow = draftFor(chosen.playerId);
    trimTownTerms(draftNow.give, model.yours.cities);
    trimTownTerms(draftNow.take, model.theirs.cities);
    const offer = offerWaiting(chosen, model);
    const offerTerms = offer === null ? null : offerDraft(state, chosen, offer);
    // Your own paper to them, standing and not yet answered (a person's seat,
    // or an answer still on its way).
    const standing = chosen.relation === 'war' ? null : model.proposals.find((paper) => paper.mine)?.id ?? null;
    // An offer of theirs comes before anything of yours: a result of your own
    // paper gives way to it (the ruling of 2026-11-25).
    if (offerTerms !== null && result !== null && !result.theirs) result = null;
    const mine = result !== null && result.seatId === chosen.playerId ? result : null;
    const view = tableView({
      offerOpen: offerTerms !== null,
      result: mine === null ? null : { kind: mine.kind, theirs: mine.theirs, peace: mine.peace },
      war: model.peace,
      waiting: standing !== null && considering !== chosen.playerId,
      thinking: considering === chosen.playerId,
    });
    // What the paper shows: the result's terms, their offer, your standing
    // paper, or your draft.
    const standingTerms = standing === null ? null : (() => {
      const raw = state.dealProposals.find((paper) => paper.id === standing);
      return raw === undefined ? null : { give: copyTerms(raw.give), take: copyTerms(raw.take) };
    })();
    const shown: DealDraft =
      mine !== null && mine.kind !== 'refused' ? mine.terms
        : offerTerms !== null && mine === null ? offerTerms
          : standingTerms !== null && considering !== chosen.playerId ? standingTerms
            : draftNow;

    room.dataset.mode = view.mode;
    const you = element('section', 'dp-side is-you');
    you.setAttribute('aria-label', 'Your side');
    you.append(drawSeat(state, seat, true, null));
    const them = element('section', 'dp-side is-them');
    them.setAttribute('aria-label', chosen.name);
    them.append(drawSeat(state, chosen.playerId, false, chosen));
    const agreed = mine !== null && mine.kind === 'agreed' ? mine : null;
    if (agreed !== null) {
      const youGot = drawGot(state, agreed.terms.take);
      const theyGot = drawGot(state, agreed.terms.give);
      if (youGot !== null) you.append(youGot);
      if (theyGot !== null) them.append(theyGot);
    }
    if (view.mode === 'bench') {
      you.append(drawShelf(chosen, model, model.yours, draftNow.give, 'give', view));
      them.append(drawShelf(chosen, model, model.theirs, draftNow.take, 'take', view));
    }
    them.append(drawSideFoot(chosen));
    room.append(you, drawTable(state, chosen, model, view, shown, mine === null ? offer : null, standing), them, drawRail(state, strip, chosen));
    body.append(room);
    if (sidePanel !== null) body.append(drawSidePanel(state, seat, sidePanel));
    restore(scrolls, focusKey);
    if (fly) {
      fly = false;
      if (!still()) flight(chosen.playerId, seat);
    }
  }

  /** Puts the scrolled lists back where they were, and the keyboard on its control. */
  function restore(scrolls: Map<string, number>, focusKey: string | null): void {
    for (const node of body.querySelectorAll<HTMLElement>('[data-scroll]')) {
      const top = scrolls.get(node.dataset.scroll ?? '');
      if (top !== undefined) node.scrollTop = top;
    }
    if (focusKey === null) return;
    const target = Array.from(overlay.querySelectorAll<HTMLElement>('[data-focus]')).find(
      (node) => node.dataset.focus === focusKey,
    );
    if (target !== undefined && !(target as HTMLButtonElement).disabled) target.focus({ preventScroll: true });
  }

  /**
   * Repaints the controls under the paper, so a gold figure being typed keeps
   * its field and its cursor, and Propose follows every figure.
   */
  function repaintLive(): void {
    const state = options.getState();
    const seat = options.getPlayerId();
    const row = chosenCourt(courtStrip(state, seat), selectedId);
    if (!row) return;
    const model = dealPanel(state, seat, row.playerId);
    const draftNow = draftFor(row.playerId);
    const mine = result !== null && result.seatId === row.playerId ? result : null;
    const view = tableView({
      offerOpen: false,
      result: mine === null ? null : { kind: mine.kind, theirs: mine.theirs, peace: mine.peace },
      war: model.peace,
      waiting: false,
      thinking: considering === row.playerId,
    });
    body.querySelector('.dp-acts')?.replaceWith(drawActs(state, row, model, view, draftNow, null, null));
    if (mine === null) body.querySelector('.dp-paper .dp-paper-say')?.remove();
  }

  /**
   * The goods leave the paper for the side that gets them, and the paper keeps
   * its record. Only on an agreement, and never with reduced motion.
   */
  function flight(themId: number, youId: number): void {
    const frame = body.getBoundingClientRect();
    let order = 0;
    for (const [half, toSeat] of [['give', themId], ['take', youId]] as const) {
      const to = body.querySelector<HTMLElement>(`.dp-portrait[data-seat="${toSeat}"]`);
      if (!to || typeof to.animate !== 'function') continue;
      const goal = to.getBoundingClientRect();
      for (const chip of body.querySelectorAll<HTMLElement>(`.dp-paper .dp-cell[data-half="${half}"] .dp-chip`)) {
        const from = chip.getBoundingClientRect();
        const ghost = chip.cloneNode(true) as HTMLElement;
        ghost.classList.add('dp-fly');
        ghost.style.left = `${from.left - frame.left}px`;
        ghost.style.top = `${from.top - frame.top}px`;
        body.append(ghost);
        const dx = goal.left + goal.width / 2 - (from.left + from.width / 2);
        const dy = goal.top + goal.height / 2 - (from.top + from.height / 2);
        const motion = ghost.animate(
          [
            { transform: 'translate(0, 0)', opacity: 1 },
            { transform: `translate(${dx}px, ${dy}px) scale(0.7)`, opacity: 0.1 },
          ],
          { duration: 750, delay: 250 + 70 * order, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'both' },
        );
        order += 1;
        motion.onfinish = () => ghost.remove();
      }
    }
  }

  // --- keys ------------------------------------------------------------------------

  /**
   * The arrow keys on the list of courts: move the keyboard to the next court
   * (`stripStep`). Moving does not choose; Enter (a press of the face) does.
   */
  function stepStrip(event: KeyboardEvent): boolean {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || active.dataset.court === undefined || !body.contains(active)) return false;
    const strip = courtStrip(options.getState(), options.getPlayerId());
    const next = stripStep(strip, Number(active.dataset.court), event.key);
    if (next === null) return false;
    event.preventDefault();
    body.querySelector<HTMLElement>(`[data-court="${next}"]`)?.focus();
    return true;
  }

  /** The keys of the paper's controls: A accepts, D denies, P proposes. */
  const ACT_KEYS: Readonly<Record<string, string>> = { a: 'offer-accept', d: 'offer-deny', p: 'send' };

  /**
   * A, D and P press the control they name, when it is on the paper and can
   * be pressed. Not while a field has the keyboard, not with a modifier, not
   * under the Deals in force panel, and not while the confirm card (which is
   * outside this sheet) has the keyboard.
   */
  function actKey(event: KeyboardEvent): boolean {
    if (event.metaKey || event.ctrlKey || event.altKey || sidePanel !== null) return false;
    const focusKey = ACT_KEYS[event.key.toLowerCase()];
    if (focusKey === undefined) return false;
    const active = document.activeElement;
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement || active instanceof HTMLSelectElement) return false;
    if (active instanceof HTMLElement && active !== document.body && !overlay.contains(active)) return false;
    const control = body.querySelector<HTMLButtonElement>(`[data-focus="${focusKey}"]`);
    if (control === null || control.disabled) return false;
    event.preventDefault();
    event.stopPropagation();
    control.click();
    return true;
  }

  // --- drag: pointer events, mouse and touch ------------------------------------------

  /**
   * A token dragged onto the table goes on the paper; a chip dragged off the
   * paper comes back. A press that does not move stays a plain press. A
   * mostly upright touch move on a towns row scrolls the list.
   */
  function onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 || drag !== null) return;
    const target = event.target as HTMLElement | null;
    const el = target?.closest<HTMLElement>('[data-tok], [data-chip]') ?? null;
    if (el === null || !body.contains(el) || target?.closest('[data-nodrag]')) return;
    if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') return;
    drag = {
      el,
      x: event.clientX,
      y: event.clientY,
      touch: event.pointerType === 'touch',
      slow: el.dataset.slowdrag !== undefined,
      ghost: null,
      dx: 0,
      dy: 0,
    };
    document.addEventListener('pointermove', onPointerMove, { passive: false });
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerUp);
  }

  function onPointerMove(event: PointerEvent): void {
    if (drag === null) return;
    if (drag.ghost === null) {
      const across = Math.abs(event.clientX - drag.x);
      const down = Math.abs(event.clientY - drag.y);
      if (across + down < DRAG_START_PX) return;
      if (drag.slow && drag.touch && down > across) {
        endDrag();
        return;
      }
      const box = drag.el.getBoundingClientRect();
      const ghost = drag.el.cloneNode(true) as HTMLElement;
      ghost.classList.add('dp-ghost');
      ghost.removeAttribute('data-focus');
      ghost.style.width = `${box.width}px`;
      ghost.setAttribute('aria-hidden', 'true');
      overlay.append(ghost);
      drag.ghost = ghost;
      drag.dx = event.clientX - box.left;
      drag.dy = event.clientY - box.top;
      body.classList.add('is-dragging');
    }
    drag.ghost.style.left = `${event.clientX - drag.dx}px`;
    drag.ghost.style.top = `${event.clientY - drag.dy}px`;
    event.preventDefault();
  }

  function onPointerUp(event: PointerEvent): void {
    const was = drag;
    endDrag();
    if (was === null || was.ghost === null) return;
    if (event.type !== 'pointercancel') {
      const under = document.elementFromPoint(event.clientX, event.clientY);
      const onTable = under !== null && under.closest('[data-table]') !== null && body.contains(under);
      if (was.el.dataset.tok !== undefined) {
        // A token on the table goes on the paper, if it is not there already.
        if (onTable && was.el.getAttribute('aria-pressed') !== 'true') was.el.click();
      } else if (under === null || under.closest('[data-paper]') === null) {
        // A chip off the paper comes back.
        was.el.querySelector<HTMLButtonElement>('[data-remove]')?.click();
      }
    }
    // The click that the browser sends after the release is not a press.
    eatClick = true;
    window.setTimeout(() => {
      eatClick = false;
    }, 0);
  }

  function endDrag(): void {
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('pointercancel', onPointerUp);
    drag?.ghost?.remove();
    drag = null;
    body.classList.remove('is-dragging');
  }

  function onClickCapture(event: MouseEvent): void {
    if (!eatClick) return;
    event.stopPropagation();
    event.preventDefault();
  }

  body.addEventListener('pointerdown', onPointerDown);
  body.addEventListener('click', onClickCapture, true);

  /**
   * The frame (`modalShell.ts`): `hidden` is the whole of the screen state, the
   * ×, Escape and a press on the ground all arrive at one `close`, and the
   * disposer is the game's.
   */
  const shell = createModalShell({
    overlay,
    body,
    closeButton,
    trigger,
    doors: options.doors,
    onOpen: () => options.onOpen?.(),
    draw,
    onKey: (event) => {
      if (event.defaultPrevented) return true;
      // Escape shuts the Deals in force panel before it shuts the sheet.
      if (event.key === 'Escape' && sidePanel !== null) {
        event.preventDefault();
        event.stopPropagation();
        closePanel();
        return true;
      }
      if (stepStrip(event)) return true;
      if (actKey(event)) return true;
      if (event.key !== 'Tab') return false;
      // The list of courts keeps one tab stop (the chosen court); its other
      // faces are reached with the arrow keys, so they are not counted here.
      const nodes = Array.from(
        overlay.querySelectorAll<HTMLElement>('button:not(:disabled):not([tabindex="-1"]),input:not(:disabled),[tabindex="0"]'),
      ).filter((el) => el.getClientRects().length > 0 && el.closest('[hidden]') === null);
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
        return true;
      }
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
        return true;
      }
      return false;
    },
    onClose: () => {
      selectedId = null;
      forgetTalk();
      sidePanel = null;
      endDrag();
    },
    onDispose: () => {
      endDrag();
      body.removeEventListener('pointerdown', onPointerDown);
      body.removeEventListener('click', onClickCapture, true);
      overlay.querySelector('.dp-head-acts')?.replaceChildren();
    },
  });

  return {
    get isOpen(): boolean {
      return shell.isOpen;
    },
    open(targetId?: number, offer?: OfferPaper) {
      const state = options.getState();
      const seat = options.getPlayerId();
      if (draftGame !== state || draftSeat !== seat) {
        drafts.clear();
        forgetTalk();
        selectedId = null;
        sidePanel = null;
        draftGame = state;
        draftSeat = seat;
      }
      if (targetId !== undefined && targetId !== selectedId) {
        selectedId = targetId;
        forgetTalk();
      }
      // A waiting offer is always on its court's paper first, so `offer`
      // needs no state of its own: it only names which court to open.
      if (offer !== undefined) sidePanel = null;
      if (shell.isOpen) shell.refresh();
      else shell.open();
    },
    close: shell.close,
    toggle: shell.toggle,
    refresh: shell.refresh,
    dispose: shell.dispose,
  };
}

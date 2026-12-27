/**
 * The offer card: pick one of N, on parchment.
 *
 * Built for the discoveries (playable.md item 3) and deliberately shaped for the
 * thing after it. Entry XV's Statecraft draft is the same gesture at a different
 * scale — a hand of cards, chosen once every few turns — and the
 * shape of that gesture is *an offer of N options, each with a name, a line of
 * flavour and a stated payoff, exactly one of which is taken*. So this component
 * knows about options and nothing about ruins: no discovery id, no yield, no
 * city, no simulation type at all crosses its boundary. The caller renders its
 * own payoff line and hands over strings.
 *
 * Generic-ish, and no further
 * ---------------------------
 * It is emphatically not a framework. There is no multi-select; it can be added
 * when there is a real caller with real requirements. What is shared today is
 * the part that would otherwise be rewritten badly: the modal's bones, the
 * keyboard contract, focus handling, and the ink/parchment language of the card
 * itself.
 *
 * There *is* a reroll now (`Offer.reroll`, 2026-09-06), and it arrived the way
 * the pass did: a real caller with a real requirement. It is a third button
 * reporting back to the caller, and the one control on the sheet that may be
 * greyed — because its price rises with every use and a price nobody can afford
 * still has to be legible.
 *
 * **And the two of them are buttons now** (the user, 2026-09-07, ruling r:
 * *"they should feel like fully featured, decorated buttons that are meant to be
 * taken sometimes for optimal play"*). They were quiet foot links beside View
 * map, which read as ways out of the sheet rather than as answers to it. They
 * are the house's own `.btn` block — the width of a card each, in their own row
 * under the hand, with the figure on the face and the sentence that made it
 * underneath. Nothing about what they *do* moved; what moved is that they look
 * like the decisions they are.
 *
 * They stand in **one centred row** and in one pair of house weights since item
 * (ccc) (the user, 2026-09-08): the corners and the two poster grounds are gone,
 * a mark and the primary/quiet weight tell them apart, and the sheet's foot now
 * reads as the same family as the confirm card's pair. `answer` carries the
 * whole of that reasoning.
 *
 * Modal, and it means it
 * ----------------------
 * This is the one screen in the interface that is genuinely blocking, and that is
 * a design decision rather than an oversight. Everything else here — the turn
 * splash, the notices, the panels — can be ignored or dismissed, because the
 * player can always come back to it. An offer cannot be come back to by any other
 * route: the boon sits on the empire until it is spent, and Esc would mean
 * "throw it away", which is not a thing the player asked for. So there is no
 * dismiss and no close button; the only way out is to choose, and the End Turn
 * blocker is what stops the player wandering off before they do.
 *
 * **A pass is a choice, never a dismiss.** `Offer.pass` puts a second answer on the
 * sheet, "take none of these", and it is a button that reports back to the caller,
 * which sends a command, exactly as taking a card does. View map keeps the offer
 * and a pass spends it, so the two must never look alike. Only the Doctrine offer
 * carries one. The Order draft had one until 2026-12-23, when Reform became its
 * only other answer.
 *
 * Hidden is not dismissed
 * -----------------------
 * The one thing that *was* an oversight: a draft asks "which of these three",
 * and the answer depends on the board — which city is starving, where the
 * frontier is, whether that wonder is worth the hammers — and the sheet was over
 * the board (user, 2026-08-27). So there is now a **View map** control, and it is
 * emphatically not a dismiss:
 *
 *   · nothing is spent. The offer is still on the empire, still first in
 *     `firstBlocker`, still what End Turn stops on. Not one command is sent.
 *   · the sheet is put away and the *offer is kept*, so reopening deals the same
 *     cards in the same order with the same indices — which it must, because an
 *     offer is drawn once at the moment it opens (CLAUDE.md) and a redraw would
 *     make the deal a function of when somebody looked at a screen.
 *   · the return is *persistent and obvious*: the caller raises a pinned chip and
 *     End Turn's own blocker leads back here, which is the affordance this
 *     interface already uses for "you owe the turn something".
 *
 * Which is why Escape now does something here after years of doing nothing, and
 * why it still does not mean "throw it away": it means "let me look first".
 * `phaseAfter` is the whole of that distinction, written down as three states so
 * the difference between *hidden* and *gone* is a thing a test can hold still.
 *
 * The quiet sheet (Quiet Table, build stage 2)
 * --------------------------------------------
 * The sheet is the great person board's since stage 2 (the user, on the Order
 * draft: "Lets make sure this is basically the same as the great people draft
 * screen, just with order cards"). The head carries the title, the offer's
 * facts, "The offer waits. Nothing is spent." and the ×, which is View map.
 * The foot carries the reroll at the left and the pass and the take button at
 * the right. **A click chooses a card and the take button takes it**; Enter on
 * a card takes it in one key. The cards are revealed one by one after a short
 * hold on their backs (`OFFER_REVEAL` in `cardDeal.ts`), and a press or a key
 * during the reveal turns them all up and does nothing else.
 *
 * Data is data
 * ------------
 * Every string arrives as a text node, never as markup: a city's name, a unit's
 * name and a line of flavour are all data, and data never gets to be HTML. That
 * is `turnSplash.ts`'s rule and it is the same rule here for the same reason.
 */

import type { RerollCurrency } from '../sim/religion';
import { STAMP_TIMING, type StampReading, cardStampNode, playCardStamp, stampIsEmpty } from './cardStamp';
import { OFFER_REVEAL, cardBack, revealDelay, revealEndsAt } from './cardDeal';
import { type GoalCounter, goalCounterNode } from './goalCounter';
import { type ScalerFigure, scalerFigureNode } from './scalerFigure';
import { setDescriptorText } from './keywords';
import { type SuitFace, dressSuitFace } from './suitFace';
import { yieldElement as element } from './yieldMark';
import { wantsMotion } from './motion';

// --- the back ---------------------------------------------------------------
//
// The deal's timing and the card back live in `cardDeal.ts` since batch UX10,
// so the Faith sheet's Bonuses tab can deal its cards the same way.

/**
 * The two answers' marks: deal these again, and take none of them.
 *
 * Characters rather than drawings, and the deck's seven emblems are deliberately
 * not among them: an answer is not a card, and lending the pass a card's plate
 * would put it in the hand it is refusing. `⟳` is already this interface's mark
 * for a thing that comes round again (the Compendium's "A turn, in order"), and
 * `⊘` is the plainest "none of these" a system font can be relied on for.
 *
 * They are here rather than in `style.css` as `content:` for the module's own
 * reason: a mark is *what the answer is*, the same class of fact as its label,
 * and a label is not a thing this file leaves to a stylesheet.
 */
const REROLL_MARK = '⟳';
const PASS_MARK = '⊘';
/** A step up to the next tier. */
const REFORM_MARK = '⇧';

/** Keys that are only held with another: they do not end the reveal on their own. */
const MODIFIER_KEYS: ReadonlySet<string> = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock']);

/**
 * **A slip of the star chart, printed on a charter's card** (Scientific batch
 * S10, `docs/plans/mockups/charter-ux.html` step 1).
 *
 * A technology charter's choice is a chair card now or a research path, and a
 * path cannot be judged without its price. So the card carries a small piece of
 * the night chart: the technology, its age, its price as a list for this
 * empire, the total, and the turns at the current rate. It wears the chart's
 * night colours, so a player learns at a glance that the card is about the
 * chart.
 *
 * Strings only, like everything else that crosses this boundary: the caller
 * (`charterOfferParts` in `charterTech.ts`) has already read the simulation's
 * price list and composed every figure.
 */
interface OfferSlip {
  /** The technology's glyph. */
  glyph: string;
  /** Its name. "Mechanics". */
  name: string;
  /** Its age, as the chart labels it. "ÆRA III". */
  age: string;
  /** The price list, one line each; the first figure plain, the rest signed. */
  lines: readonly { label: string; figure: string }[];
  /** The total, with its glyph. Printed through the yield printer. */
  total: string;
  /** "~14 turns" at the current rate. */
  turns: string;
  /** The words after the turns. "yours alone". */
  note: string;
}

/** One thing a player may take. Strings only — see the module docblock. */
export interface OfferOption {
  /** The name on the card. "Star tablets". */
  title: string;
  /**
   * The payoff, stated as the exact number the empire will receive: "+20⚙ to
   * Uruk", "+15🔬", "A free Scout". The caller composes it, because glyphs are
   * the interface's table (`figures.ts`) and the amounts are the simulation's.
   *
   * It is set as the card's **eyebrow** — the small mono line at the top of the
   * frame — because on a Statecraft card that is what it is: "military order",
   * "permanent", "2 military · 1 economic". A discovery's `+20⚙ to Uruk` is the
   * same sentence about a different kind of gift.
   */
  payoff: string;
  /**
   * **Small chips under the name** — the standing of the card, in the caller's
   * own terms: "Rare". One chip each, in the caller's order; absent or empty
   * draws none. Since batch DS8 no Order hand passes one: the A3 face shows the
   * rarity, and the card's keyword is its first clause.
   *
   * A **label, an opaque tone and an optional mark**, and the tone is exactly
   * what `line` is and for exactly that reason: a chip wants the ink of
   * whatever it stands for, and which ink that is is a thing `style.css`
   * decides. The mark is a single character set before the label and hidden
   * from the reading — the caller has already chosen it, and this component
   * still knows nothing about decks, rarity or charters and must not start
   * guessing (`deckBadges.ts` is where all three live).
   */
  badges?: readonly { label: string; tone?: string; mark?: string }[];
  /** One line of flavour, set in the name face. */
  flavor: string;
  /**
   * What this would finish on the spot — "completes Granary", "grows to 4",
   * "completes Mining" — or absent. The whole point of a windfall settling
   * instantly is worth saying *before* the choice, not after it.
   */
  note?: string;
  /**
   * The same, as **separate clauses** — one line each, and each able to say that
   * it is a promise the game has not made.
   *
   * `note` joins a card's clauses with a middle dot, which is right for three
   * short ones and wrong the moment one of them is *declared and not built*: a
   * struck-through half inside a joined string cannot be struck through at all,
   * and the card would be quietly claiming a rule it does not have. So a caller
   * with a `deferred` half hands over the list and the card rules each line on
   * its own.
   *
   * Strings, like everything else that crosses this boundary — the caller has
   * already turned a `CardClause` into text and a flag, and this component still
   * knows nothing about cards. `note` and `notes` are not exclusive; nothing
   * uses both today.
   */
  notes?: readonly { text: string; deferred?: boolean }[];
  /**
   * A commission's counter, one entry per part of its goal (batch C, ruling
   * (qqqqqq) 15). Plain numbers and words, drawn by `goalCounter.ts`, which
   * imports nothing from the simulation; absent on every other card.
   */
  progress?: readonly GoalCounter[];
  /**
   * A Scaler's current value (batch DS8): what the card gives now, as a figure
   * composed in `YIELD_GLYPH`. Drawn by `scalerFigure.ts`, which imports
   * nothing from the simulation; absent on every other card.
   */
  scaler?: ScalerFigure;
  /**
   * Why this payoff would be wasted, or absent. An empire with no cities has
   * nowhere to put a lump of food, and a card that quietly paid it nowhere
   * would be the interface keeping a secret.
   */
  warning?: string;
  /**
   * A last small line under the flavour: what this name actually was.
   *
   * The great-person card's kernel — "vizier, physician, the first architect
   * with a name" — and the register is Entry III's: the flavour is what the
   * person *said*, the footnote is why anybody remembers them. Set below the
   * flavour rather than inside it because they are two different voices, and a
   * card that ran them together would be putting an encyclopaedia entry in
   * italics.
   */
  footnote?: string;
  /**
   * The accent key this card is drawn in, reaching the DOM as `data-line` and
   * resolved to ink by one block of `style.css`. A **string**, not a `CardLine`:
   * the module docblock's rule holds, and the caller looks the key up in
   * `ui/cardLine.ts`, which is where the interface decides what a line looks
   * like. Absent is the neutral card, which is most of the good ones.
   */
  line?: string;
  /**
   * The emblem in the middle of the frame, as a ready CSS `url(…)` value for the
   * mask. A picture rather than an id, for the same boundary reason — see
   * `cardLineMarkUrl`.
   */
  emblem?: string;
  /**
   * **A picture window the caller draws**, set where the emblem goes. The
   * belief offer passes the belief's arched window (`beliefWindowNode`): its
   * vignette, or its drawn mark when it has none. This is the window the
   * Faith sheet's tablet and the In play tablet show, so the card that offers
   * a belief and the tablet that holds it look alike.
   *
   * A function that returns an element, as `dress` is, because a picture is
   * not a string. This component only places it and sizes it: the window
   * spans the card's width, and every window in the hand is made shorter
   * when the hand would not fit on the screen (`fitPictures`). Never beside
   * an emblem.
   */
  picture?: () => HTMLElement;
  /**
   * **A government's chairs** (batch C2b), drawn in the middle of the card in
   * place of an emblem: one small chair for each chair it lays out, in its
   * type's ink, and the mix in words under them — "2 Military · 1 Economic ·
   * 1 Civic · 1 Wildcard". The chairs are what a government *is* since batch
   * C2, so they are the picture.
   *
   * Plain strings and numbers, like everything else that crosses this
   * boundary: `ink` is the chair type's key, which `style.css` resolves through
   * `data-ink`, and `word` is the type in words. The caller builds them
   * (`offerChairsOf` in `chairs.ts`). Never beside an emblem.
   */
  chairs?: readonly { ink: string; count: number; word: string }[];
  /**
   * What the accent *is*, in words — "The Wild Hunt". It becomes the card's
   * `title`, so the one thing a colour cannot do (say its own name) is done by
   * the platform's own tooltip rather than by a legend nobody would read.
   */
  lineName?: string;
  /**
   * What this card would be **worth**, for the stamp — and the one thing on this
   * face that is deliberately not shown while the offer is up.
   *
   * The choreography is the mock's (`docs/history/doctrine-ideas.md`, Part IV, the
   * design of record): during selection every card wears the small flourish and
   * **no digits at all**, because a hand of three figures is a hand that has
   * already chosen for the player. The pick reveals the taken card's number —
   * counted up, or thunked for a card that pays on an occasion — and the sheet
   * leaves a beat later.
   *
   * Still numbers and strings, so the module's boundary rule holds: the caller
   * has already turned an impact list into glyphs and integers (`stampReading`
   * in `cardStamp.ts`) and this component still knows nothing about cards.
   */
  stamp?: StampReading;
  /**
   * **The A3 face** (batch C1, `suitFace.ts`): the suit that shows the deck,
   * the ink that shows the type and the rank that shows the rarity. An Order's
   * option carries one, and the card is then drawn as the A3 hand card instead
   * of the emblem face: the rank's frame and ornament, the suit in its
   * medallion, the name and the rules, and the deck at the foot.
   *
   * Plain strings, like everything else that crosses this boundary: the caller
   * builds it (`orderSuitFace` in `deckBadges.ts`) and this component only draws
   * it. An option with a face needs no `emblem`, `line` or `lineName`, and its
   * `payoff` eyebrow is not drawn, because the foot names the deck and the
   * face's caption says the rest.
   */
  suit?: SuitFace;
  /**
   * The slip of the star chart a technology charter's card carries (see
   * `OfferSlip`), drawn under the clauses. Absent on every other card. When
   * the card's stamp is a charter's "Opened" stamp, the stamp lands on the
   * slip rather than in the usual seat.
   */
  slip?: OfferSlip;
  /**
   * **A face the caller draws** (Quiet Table, build stage 2). The Order draft
   * draws the Council's engraved face and the great person offer the great
   * person card (`offerFaces.ts`); this component still knows nothing about
   * either. It wraps the face in the card's button, puts a commission's
   * counter, a Scaler's value, a warning and the stamp's seat where the face
   * says (`DressedFace.seat`), and draws a charter's slip under the face. The
   * face draws the name, the rules and the flavour, so `note`, `notes`,
   * `flavor` and `footnote` are not drawn again.
   */
  dress?: () => DressedFace;
}

/**
 * A face a caller drew (`OfferOption.dress`): the face itself, the element
 * the stamp's seat and the small lines go into, and how the face fits its
 * words once it is on the page.
 */
export interface DressedFace {
  face: HTMLElement;
  seat: HTMLElement;
  fit?: () => void;
}

/** A drawn face's designed width in pixels, and its height over its width. */
export interface OfferShape {
  width: number;
  ratio: number;
}

/** What the card is asking about. */
export interface Offer {
  /** The illustrated hand uses the same controls, timing and focus as any other offer. */
  kind?: 'order' | 'government' | 'doctrine' | 'greatPerson' | 'belief' | 'discovery';
  /** The small caps line above the title. "an ancient ruin". */
  eyebrow: string;
  /** The heading. "The stones remember". */
  title: string;
  options: OfferOption[];
  /**
   * A **heavier frame** for a choice that cannot be taken back: the Doctrine
   * draft and the government triple wear it, an Order draft and a discovery do
   * not (Entry XV.b — the benders against the staples).
   *
   * A data attribute on the overlay rather than a second component, because the
   * card is the same card: same bones, same keyboard contract, same focus
   * handling, and one rule in `style.css` about what gilt means. A second
   * component would be the moment the two drifted on how Escape behaves.
   */
  weight?: 'heavy';
  /**
   * One line under the heading, for a choice that needs a sentence of its own —
   * "adopting lays out new chairs and lifts every seal". Absent on most cards.
   */
  note?: string;
  /**
   * Why this hand is wider than the table deals — one composed line per source,
   * "+1 · Wonder · The Oracle".
   *
   * The interface's half of `explainOfferSize` (`src/sim/statecraft.ts`): the
   * size of an offer is a fold, and a fold that nobody prints is a card the
   * player paid for and cannot see working. Strings, like everything else that
   * crosses this boundary — the caller formats the sign and the sim supplies the
   * label, so no wording is invented here that the card does not already say.
   * Absent, or empty, on an offer dealt at the base size, which is most of them.
   */
  widening?: string[];
  /**
   * **The second answer**: take none of these.
   *
   * Present only on an offer that has one, which today is the Doctrine offer.
   * It is a *choice* and not a dismiss — see the
   * module docblock — so it reports back to the caller, which dispatches a
   * command, exactly as a pick does; the offer is spent either way.
   *
   * Both strings, like everything else that crosses this boundary. The caller
   * writes what passing does and what it costs, because this component knows
   * nothing about drafts or Doctrines and must not start guessing.
   */
  pass?: {
    /** The button's own words. "Pass". */
    label: string;
    /**
     * The line **on the face**, set in tabular mono under the label: what this
     * answer costs or gives.
     *
     * A string, like everything else that crosses this boundary: the caller has
     * asked the simulation what the figure is and composed the glyph.
     */
    figure: string;
    /** The line under it, in the foot's quiet voice, and the words on hover. */
    note: string;
  };
  /**
   * **Reform**, printed as a deck upgrade: give up the hand and open the next tier
   * (the user, 2026-12-23 and 2026-12-26).
   *
   * It spends the offer, as a pass does. The face prints what a draft costs now
   * and what it will cost afterwards, because the jump is the whole risk of the
   * choice and the player must see it before pressing. `disabled` greys it, and
   * `note` then says why.
   */
  reform?: {
    /** "Upgrade decks to Tier II". */
    label: string;
    /** The culture the tier itself costs, or absent for a tier that opens at once. */
    cost?: string;
    /** What the next draft costs after the Reform and now, or absent when it stays the same. */
    price?: { after: string; now: string };
    /** What the Reform gives and what it ends, on hover. */
    note: string;
    disabled?: boolean;
  };
  /**
   * **The third answer**: deal these again, for a price.
   *
   * Present only on an offer that may be rerolled — the Order draft for faith,
   * a prophet's or the ladder's belief hand for nothing (the ruling of
   * 2026-09-06). It is neither a pick nor a pass: the offer is spent and a new
   * hand takes its place on the same sheet, so the caller dispatches a command
   * and then shows the fresh hand exactly as it showed this one.
   *
   * `disabled` is the one place this component draws a greyed control, and it
   * is here because the price is the point: a reroll nobody can afford must
   * still print what it would cost and why it is out of reach, or the rising
   * price the design is built on is invisible until the moment it is paid.
   * Strings, like everything else that crosses this boundary — the caller has
   * already folded the price into words.
   */
  reroll?: {
    /** The button's own words. "Ask again". */
    label: string;
    /** The price, on the face, in tabular mono. See `Offer.pass.figure`. */
    figure: string;
    /** The line under it: the fold that made the price, or why it cannot be pressed. */
    note: string;
    /** Greyed, with `note` saying why — on the face and on hover. */
    disabled?: boolean;
    /**
     * What the bank holds, said beside the button ("You have 67 faith."), as
     * the board draws it. A greyed reroll says its `note` there instead.
     */
    purse?: string;
  };
  goldReroll?: Offer['reroll'];
  /**
   * **The back the cards lie on** while they wait to turn (Quiet Table, build
   * stage 2): the Order draft's is the draft pile's, the great person offer's
   * wears the laurel and the government offer's the crown (`offerBackNode`).
   * Absent, the weave every other hand is dealt on (`cardBack`).
   */
  back?: () => HTMLElement;
  /**
   * The designed size of a drawn face (`OfferOption.dress`), which the spread
   * lays out (`dressedSpread`). The callers' table is `OFFER_FACE_SHAPES`.
   */
  shape?: OfferShape;
  /**
   * **The drawn faces stand one under another**, each a row the sheet's width:
   * the government banners (frame 7, "Three banners"). A banner is wider than
   * it is tall, so a hand of them is a column, laid out by `stackedSpread`.
   * The deal, the choice and the take are the same as for any drawn face.
   */
  stacked?: boolean;
  /** The verb on the take button: "Take" when absent, "Swear" for a government. */
  takeVerb?: string;
  /**
   * Fits a hand of drawn faces together, once they are on the page (Quiet
   * Table, build stage 3: a hand reads alike). The Order draft's is
   * `fitOrderHand`, which gives every card the size the longest one needed.
   */
  fitHand?: (faces: HTMLElement[]) => void;
}

/**
 * **The sheet's own words** (Quiet Table, build stage 2). Plain, and no number
 * in any of them.
 */
export const OFFER_WORDS = {
  /** Beside the ×, in the head: the × keeps the offer. */
  waits: 'The offer waits. Nothing is spent.',
  /** The ×'s spoken name. It is View map, never a close. */
  viewMap: 'View map',
  viewMapTitle: 'Look at the board. The offer waits and nothing is spent. Esc does the same.',
  take: 'Take',
} as const;

/** The take button's words: the verb and the chosen card's name. */
export function takeLabel(verb: string | undefined, title: string): string {
  return `${verb ?? OFFER_WORDS.take} ${title}`;
}

/**
 * Where an offer stands with this component: not held, held and on screen, or
 * held and put away while the player looks at the board.
 *
 * Three states rather than a boolean, because the difference between the last
 * two is the whole of what View map had to get right — a hidden sheet is still
 * an unanswered offer, and treating it as gone is the bug where a player looks
 * at their capital and finds the draft has evaporated.
 */
type OfferPhase = 'none' | 'shown' | 'hidden';

/**
 * What can happen to an offer. `show` deals one; the rest act on one held.
 *
 * `'take'` is *answered*, not *a card was picked*: a pass spends the offer as
 * surely as a pick does, and a second event for it would be a second way to
 * reach the same state that some future reader has to keep in step with this
 * one.
 */
type OfferEvent = 'show' | 'viewMap' | 'reopen' | 'take' | 'clear';

/**
 * The state machine, pure, and it *is* the component's own — `createOfferCard`
 * keeps its phase by running this rather than by setting flags beside it, which
 * is what makes asserting it here worth anything (this suite has no jsdom).
 *
 * The two rules that matter and would otherwise be an `if` somebody deletes:
 *
 *   · **`viewMap` from `'none'` is nothing at all.** Escape with no offer up
 *     must not put the interface into a state where a "Return to the offer" chip
 *     points at nothing.
 *   · **`viewMap` never becomes `'none'`.** Only taking a card and an explicit
 *     `clear` (a new game) end an offer. If hiding could end one, the boon would
 *     be thrown away by the key players press to close things.
 *
 * `reopen` from `'shown'` is idempotent rather than an error: the chip and the
 * End Turn blocker can both lead back here and pressing the second after the
 * first should simply leave the card where it is.
 */
export function phaseAfter(phase: OfferPhase, event: OfferEvent): OfferPhase {
  switch (event) {
    case 'show':
      return 'shown';
    case 'viewMap':
      return phase === 'none' ? 'none' : 'hidden';
    case 'reopen':
      return phase === 'none' ? 'none' : 'shown';
    case 'take':
    case 'clear':
      return 'none';
  }
}

export interface OfferCard {
  /**
   * Shows an offer and calls `onChoose` with the index taken. Replaces whatever
   * was showing, which cannot happen today — a player may hold only one offer at
   * a time (`discoveryClaimError`) — and is the right behaviour if it ever can.
   *
   * `onPass` is the second answer, and it is called for the same reason
   * `onChoose` is: the caller dispatches a command. It is only ever reachable on
   * an offer that carries `Offer.pass`, so a caller that gave one and no handler
   * has written a button that does nothing — pass both or neither.
   */
  show(
    offer: Offer,
    onChoose: (index: number) => void,
    onPass?: () => void,
    onReroll?: (currency: RerollCurrency) => void,
    onReform?: () => void,
  ): void;
  /** True while a card is up. `main.ts` asks, to keep hotkeys off the board. */
  readonly isOpen: boolean;
  /**
   * True while an offer is **held** — on screen or put away behind View map.
   *
   * The question `isOpen` cannot answer and the caller needs: whether to draw
   * the chip that leads back, and whether a fresh `show` would be re-dealing
   * something the player is already holding. See `OfferPhase`.
   */
  readonly isPending: boolean;
  /**
   * Puts the sheet away **without spending the offer**, and answers whether
   * there was one to put away. Escape and the View map button, and nothing else.
   */
  viewMap(): boolean;
  /** Deals the held offer again — same cards, same order, same indices. */
  reopen(): void;
  /** Takes the card down without choosing. For a new game, not for a player. */
  clear(): void;
  dispose(): void;
}

/** The window the spread is being laid out in. */
interface OfferStage {
  width: number;
  height: number;
}

interface OfferSpread {
  /** Cards in the flanking row — what these numbers were computed for. */
  count: number;
  /** The sheet's width. */
  sheet: number;
  /** One flanking card's width. */
  card: number;
  /** One flanking card's min-height: the tarot proportion, or the room. */
  height: number;
  /** The emblem's side. */
  emblem: number;
  /** Type scale, 1 at the designed three. */
  scale: number;
  /**
   * **The A3 hand card's scale** (batch C1): 1 at the board's 200 × 310, held
   * down by the card's width and by the room the spread has for its height.
   * Its own figure rather than `scale`, because the A3 card was drawn at 200
   * wide and the emblem face at 265, and the A3 card carries more above its
   * name (the rank and a larger medallion).
   */
  suitScale: number;
  /** What the spread stands, overlay padding to overlay padding. */
  total: number;
}

/**
 * The stylesheet's own numbers, and they must stay the stylesheet's.
 *
 * Every one of these is a length in the `.offer-*` block; they are here because
 * the fit is arithmetic and arithmetic cannot be done in a selector. A change to
 * either side without the other is a spread that thinks it fits and does not —
 * which is what `test/ui/offerCard.test.ts` is for.
 */
const OVERLAY_PAD = 24;
const SHEET_PAD_X = 20;
const SHEET_PAD_Y = 38;
const GAP = 12;
/** The head: eyebrow, title, lede, the widening chips, the rule and its margin. */
const HEAD = 119;
/**
 * Everything under the hand: the two **answers** — the reroll and the pass, one
 * centred row of a button a card wide each, with their notes beneath — and the
 * View map strip below them.
 *
 * In the budget for the same reason `HEAD` is: the row's height is what is
 * *left*, and a strip added to the sheet without being subtracted here is a
 * spread that thinks it fits and does not.
 *
 * It is the **full** foot, reserved on every offer — including a discovery's,
 * which carries neither answer. A budget that varied with the controls would
 * make the same hand a different size on two sheets, and the room is there: the
 * arithmetic still fits five cards on the shortest window this game is played
 * on (`test/ui/offerCard.test.ts`).
 */
const FOOT = 132;
/** A hair of air at the foot, so "exactly fits" is never "exactly overflows". */
const SLACK = 10;

const CARD_MIN = 132;
const CARD_MAX = 300;
/** The card the type was drawn for: scale 1, emblem 56. */
const CARD_DESIGNED = 265;
/**
 * What a designed card's *content* stands, measured: title, clauses, emblem and
 * flavour at scale 1 in a 265-wide frame.
 *
 * The second half of the scale rule, and the one a width-only scale was missing.
 * A card's height is `max(the proportion, what is written on it)`, so a spread
 * squeezed vertically has to shrink the **writing** or the cards silently grow
 * past the room the arithmetic promised them. Content scales very nearly with
 * the type scale, so the ratio of the height granted to the height a full-size
 * card wants *is* the scale that makes it fit.
 */
const CONTENT_AT_ONE = 290;
/** The A3 hand card's designed width: the board's 200 × 310. */
const SUIT_DESIGNED = 200;
/**
 * What an A3 hand card's content stands at scale 1, estimated from the board's
 * metrics: the rank band and medallion (128), a two-line name, three lines of
 * rules, the stamp, a two-line flavour and the foot. The board's own cards carry
 * no stamp and no flavour and stand 310; this is the height the scale has to fit.
 */
const SUIT_CONTENT_AT_ONE = 360;
const SCALE_MIN = 0.74;
const TAROT_RATIO = 1.55;
const HEIGHT_MIN = 210;
const HEIGHT_MAX = 400;
const SHEET_BASE = 880;
const SHEET_PER_CARD = 90;
/**
 * The smallest a picture window is drawn when a hand would not fit the screen
 * (`fitPictures`), as a share of the card's width, and the pixels of air it
 * leaves so that "fits" is never "just overflows".
 */
const PICTURE_MIN = 0.5;
const PICTURE_SLACK = 4;

function clamp(low: number, value: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/**
 * How big the cards are when there are `count` of them in the row.
 *
 * **The spread has to fit any size now** (user, 2026-08-27), because how many
 * cards an offer deals is a *fold* rather than a constant: the base is three,
 * The Oracle adds one to every Statecraft draft, the Leaning Tower adds one to
 * every draft of every kind, and a great person adds one on top of that. Five is
 * the cap (`rules.offers.max`) and five is what this lays out.
 *
 * Computed here rather than in `style.css`: a spread that overflows at
 * 1280×720 is exactly the sort of thing
 * that is quietly wrong on every offer at once, and a stylesheet cannot be asked
 * whether it fits. The stylesheet is handed the five numbers as custom
 * properties and does the drawing; this is the arithmetic, pure and testable
 * against a stage.
 *
 * The shape of the rule:
 *
 *   · **the sheet widens a little** per card past three, so five cards are not
 *     five slivers — but only to what the stage can hold.
 *   · **the card takes its share of what is left**, floored so it stays a card
 *     and capped so a hand of two is not two posters.
 *   · **the height is the tarot proportion, or the room there is** — whichever
 *     is smaller, which is what makes the whole spread fit at 720.
 *   · **the type and the emblem scale with the card**, so a narrow card is a
 *     small card rather than a normal card with the words falling out of it.
 */
export function offerSpread(count: number, stage: OfferStage): OfferSpread {
  const cards = Math.max(1, Math.round(count));
  const sheet = Math.min(
    SHEET_BASE + Math.max(0, cards - 3) * SHEET_PER_CARD,
    stage.width - OVERLAY_PAD * 2,
  );
  const share = clamp(
    CARD_MIN,
    Math.floor((sheet - SHEET_PAD_X * 2 - GAP * (cards - 1)) / cards),
    CARD_MAX,
  );
  const budget = stage.height - OVERLAY_PAD * 2 - SHEET_PAD_Y - HEAD - FOOT - SLACK;
  const height = clamp(HEIGHT_MIN, Math.min(Math.round(share * TAROT_RATIO), budget), HEIGHT_MAX);
  // A card is **portrait**, whatever the room allows: a hand of two on a short
  // window has the width for two posters and a poster is not a card from a deck.
  // So the height the budget granted is what the width is finally held to, and a
  // small window narrows the hand rather than flattening it.
  const card = Math.min(share, Math.round(height / 1.05));
  return {
    count: cards,
    sheet,
    card,
    height,
    emblem: clamp(28, Math.round(card * 0.21), 60),
    scale:
      Math.round(
        clamp(SCALE_MIN, Math.min(card / CARD_DESIGNED, height / CONTENT_AT_ONE), 1) * 100,
      ) / 100,
    suitScale:
      Math.round(
        clamp(SCALE_MIN, Math.min(card / SUIT_DESIGNED, height / SUIT_CONTENT_AT_ONE), 1) * 100,
      ) / 100,
    total: OVERLAY_PAD * 2 + SHEET_PAD_Y + HEAD + height + FOOT,
  };
}

/**
 * **The spread of a hand of drawn faces** (Quiet Table, build stage 2): the
 * Order draft's engraved cards and the great person cards keep their own
 * proportion, so the arithmetic is simpler than `offerSpread`'s. A card is its
 * designed width, or less when the window has no room for the row or for the
 * card's height; the sheet is as wide as the row and as tall as its content
 * (the user, on the old sheet: "There feels like too much negative space on
 * the bottom").
 *
 * The lengths below are the stylesheet's (`.offer-sheet` on a dressed hand,
 * `.offer-head`, `.offer-foot`), as `HEAD` and `FOOT` are for the emblem
 * faces; `test/ui/offerCard.test.ts` holds the result to the two stages.
 */
const DRESSED_PAD_X = 40;
const DRESSED_GAP = 28;
/** The sheet's top padding and the quiet head with its rule. */
const DRESSED_HEAD = 58;
/** The air between the head and the row, and the room a chosen card rises into. */
const DRESSED_ROW_TOP = 38;
/** The foot: its margin, the buttons, the sheet's bottom padding. */
const DRESSED_FOOT = 66;
/** Room for a lede or the widening lines, so "fits" is never "just overflows". */
const DRESSED_SLACK = 24;
/** The smallest a drawn face is drawn, as a share of its designed width. */
const DRESSED_MIN_SHARE = 0.6;

export function dressedSpread(
  count: number,
  stage: OfferStage,
  shape: OfferShape,
): { count: number; sheet: number; card: number; height: number; total: number } {
  const cards = Math.max(1, Math.round(count));
  const room = stage.width - OVERLAY_PAD * 2 - DRESSED_PAD_X * 2 - DRESSED_GAP * (cards - 1);
  const budget =
    stage.height - OVERLAY_PAD * 2 - DRESSED_HEAD - DRESSED_ROW_TOP - DRESSED_FOOT - DRESSED_SLACK;
  const card = Math.round(
    clamp(
      shape.width * DRESSED_MIN_SHARE,
      Math.min(shape.width, Math.floor(room / cards), Math.floor(budget / shape.ratio)),
      shape.width,
    ),
  );
  const height = Math.round(card * shape.ratio);
  return {
    count: cards,
    sheet: Math.min(stage.width - OVERLAY_PAD * 2, cards * card + DRESSED_GAP * (cards - 1) + DRESSED_PAD_X * 2),
    card,
    height,
    total: OVERLAY_PAD * 2 + DRESSED_HEAD + DRESSED_ROW_TOP + height + DRESSED_FOOT,
  };
}

/**
 * The lengths of a stacked hand, the stylesheet's (`.offer-sheet.is-stacked`,
 * `.offer-options[data-stack]`): the sheet's side margin, the gap between two
 * rows, and the air between the head and the first row. A chosen row does not
 * rise, so it needs no room above it.
 */
const STACKED_PAD_X = 16;
const STACKED_GAP = 10;
const STACKED_TOP = 16;

/**
 * **The spread of a stacked hand** (`Offer.stacked`, the government banners):
 * one row under another, each the shape's width, or less when the window has
 * no room for the width or for every row's height. The sheet is the board's:
 * the rows and a narrow margin either side. A row's height here is its
 * designed one; a row with a long rule grows, and the sheet scrolls before
 * anything is cut.
 */
export function stackedSpread(
  count: number,
  stage: OfferStage,
  shape: OfferShape,
): { count: number; sheet: number; card: number; height: number; total: number } {
  const rows = Math.max(1, Math.round(count));
  const room = stage.width - OVERLAY_PAD * 2 - STACKED_PAD_X * 2;
  const budget =
    stage.height -
    OVERLAY_PAD * 2 -
    DRESSED_HEAD -
    STACKED_TOP -
    DRESSED_FOOT -
    DRESSED_SLACK -
    STACKED_GAP * (rows - 1);
  const card = Math.round(
    clamp(
      shape.width * DRESSED_MIN_SHARE,
      Math.min(shape.width, Math.floor(room), Math.floor(budget / (rows * shape.ratio))),
      shape.width,
    ),
  );
  const height = Math.round(card * shape.ratio);
  return {
    count: rows,
    sheet: Math.min(stage.width - OVERLAY_PAD * 2, card + STACKED_PAD_X * 2),
    card,
    height,
    total: OVERLAY_PAD * 2 + DRESSED_HEAD + STACKED_TOP + rows * height + STACKED_GAP * (rows - 1) + DRESSED_FOOT,
  };
}

/** What the caller is told when the sheet is put away or brought back. */
interface OfferCardOptions {
  /**
   * Called whenever the phase moves, with the phase it moved to.
   *
   * One callback rather than two, so the caller cannot wire up "hidden" and
   * forget "back": the chip that leads to a hidden offer has to come down again
   * when the offer is answered, and a `take` reports `'none'` here for exactly
   * that reason.
   */
  onPhase?: (phase: OfferPhase) => void;
}

/**
 * **Everything a face prints under its name**, in reading order: the chips,
 * the rules, a commission's counter, a Scaler's value, a warning, the stamp's
 * seat, the flavour and the footnote. The emblem face and the A3 face both print it, so a
 * card's body reads the same whichever face it wears.
 */
function faceBody(option: OfferOption): HTMLElement[] {
  const nodes: HTMLElement[] = [];
  // The chips the caller handed over (U1), one each, under the name.
  // Drawn only when the caller handed some over; the tone is set as a data
  // attribute and inked by one block of `style.css`, the way the accent on
  // the frame already is.
  if (option.badges !== undefined && option.badges.length > 0) {
    const chips = element('span', 'offer-badges');
    for (const badge of option.badges) {
      const chip = element('span', 'offer-badge');
      if (badge.tone !== undefined) chip.dataset.tone = badge.tone;
      // The mark is set rather than written through the yield printer, for
      // the votive plate's reason: a character here stands for the card's
      // standing and must not be mistaken for a yield's glyph and swapped
      // for a drawing of one. Hidden from the reading — the label beside it
      // says the word out loud.
      if (badge.mark !== undefined) {
        const mark = element('span', 'offer-badge-mark');
        mark.setAttribute('aria-hidden', 'true');
        mark.textContent = badge.mark;
        chip.append(mark);
      }
      chip.append(element('span', 'offer-badge-label', badge.label));
      chips.append(chip);
    }
    nodes.push(chips);
  }
  if (option.note !== undefined) {
    // A card's clauses joined into one line — a descriptor, so the things it
    // names come out bold. Never links: this whole face is a `<button>` and
    // the click picks the card. See the clause list below, and `keywords.ts`.
    const note = element('span', 'offer-note');
    setDescriptorText(note, option.note, { linked: false });
    nodes.push(note);
  }
  // The clause list, when the caller had one to give: a line each, and the
  // ones the game has not built greyed and struck through rather than
  // silently printed as promises. Same class the Statecraft screen's card
  // faces use, so a clause reads identically wherever it appears.
  if (option.notes !== undefined && option.notes.length > 0) {
    const list = element('span', 'offer-clauses');
    for (const clause of option.notes) {
      const line = element(
        'span',
        clause.deferred ? 'offer-clause is-deferred' : 'offer-clause',
      );
      // **Bold, never a link.** An option's face is a `<button>` and the
      // click picks the card — irreversibly — so a keyword inside it may
      // not also be clickable (the ruling's middle clause, and here it is a
      // safety rule rather than a style one). The words are still marked,
      // because the same thing is being named.
      setDescriptorText(line, clause.text, { linked: false });
      if (clause.deferred) line.title = 'Declared, and not built yet';
      list.append(line);
    }
    nodes.push(list);
  }
  if (option.progress !== undefined && option.progress.length > 0) {
    nodes.push(goalCounterNode(option.progress));
  }
  if (option.scaler !== undefined) nodes.push(scalerFigureNode(option.scaler));
  // A charter's "Opened" stamp lands **on the slip** (the prototype's step 2):
  // the slip is the piece of the chart the pick opens, so the stamp marks it.
  const stampOnSlip = option.slip !== undefined && option.stamp?.opened !== undefined;
  if (option.slip !== undefined) {
    nodes.push(offerSlipNode(option.slip, stampOnSlip ? cardStampNode() : null));
  }
  if (option.warning !== undefined) {
    nodes.push(element('span', 'offer-warning', option.warning));
  }
  // The stamp's seat, **between the clauses and the flavour** (the design of
  // record). It is built wearing the flourish and never filled in here: the
  // number arrives on the pick and nowhere else.
  if (option.stamp !== undefined && !stampIsEmpty(option.stamp) && !stampOnSlip) {
    nodes.push(cardStampNode());
  }
  // **Labelled, not merely italic** (copy pass, 2026-08-28 — the
  // Compendium's ruling applied wherever a flavour field is printed). The
  // clause list directly above is the card's rules, in the same column and
  // the same reading order, so an unlabelled sentence at the foot is read
  // as one more rule. Only the label is added; the line itself is still
  // exactly what the data row wrote. Absent for a card with no flavour, so
  // a discovery's plain face gains nothing.
  if (option.flavor.length > 0) {
    const flavor = element('span', 'offer-flavor');
    flavor.append(element('span', 'flavor-label', 'Flavour'));
    flavor.append(document.createTextNode(option.flavor));
    nodes.push(flavor);
  }
  if (option.footnote !== undefined) {
    nodes.push(element('span', 'offer-footnote', option.footnote));
  }
  return nodes;
}

/**
 * **The slip of the star chart on a charter's card** (Scientific batch S10).
 *
 * Head: the glyph, the name and the age. Then the price list, one line each.
 * Then the foot: the turns, the words
 * "yours alone", and the total. Every figure is tabular mono.
 *
 * `stamp` is the "Opened" stamp's element when the card carries one. It sits
 * inside the slip, hidden while it wears the flourish, and drops onto the slip
 * on the pick (`take`, which finds it by its class wherever it is).
 */
function offerSlipNode(slip: OfferSlip, stamp: HTMLElement | null): HTMLElement {
  const box = element('span', 'offer-slip');
  box.setAttribute('aria-label', `${slip.name}, a charter technology`);
  const head = element('span', 'offer-slip-head');
  const glyph = element('span', 'offer-slip-glyph', slip.glyph);
  glyph.setAttribute('aria-hidden', 'true');
  head.append(glyph, element('span', 'offer-slip-name', slip.name), element('span', 'offer-slip-age', slip.age));
  box.append(head);
  const lines = element('span', 'offer-slip-lines');
  for (const line of slip.lines) {
    const row = element('span', 'offer-slip-line');
    row.append(element('span', 'offer-slip-label', line.label), element('b', 'offer-slip-figure', line.figure));
    lines.append(row);
  }
  const total = element('span', 'offer-slip-line is-total');
  const when = element('span', 'offer-slip-label');
  when.append(document.createTextNode(`${slip.turns} · `), element('span', 'offer-slip-note', slip.note));
  total.append(when, element('b', 'offer-slip-figure', slip.total));
  lines.append(total);
  box.append(lines);
  if (stamp !== null) box.append(stamp);
  return box;
}

/**
 * **A government's chairs, drawn** (batch C2b): a row of small chairs in their
 * types' inks, grouped by type in the order the government lays them out, and
 * the mix in words under them. The row is a picture and hidden from a screen
 * reader; the words are what it reads.
 */
export function offerChairsNode(
  chairs: readonly { ink: string; count: number; word: string }[],
): HTMLElement {
  const block = element('span', 'offer-chairs');
  const row = element('span', 'offer-chair-row');
  row.setAttribute('aria-hidden', 'true');
  for (const entry of chairs) {
    const group = element('span', 'offer-chair-group');
    for (let index = 0; index < entry.count; index++) {
      const chair = element('span', 'offer-chair');
      chair.dataset.ink = entry.ink;
      group.append(chair);
    }
    row.append(group);
  }
  block.append(row);
  block.append(
    element('span', 'offer-chair-words', chairs.map((entry) => `${entry.count} ${entry.word}`).join(' · ')),
  );
  return block;
}

/**
 * **An Order's A3 hand card**, as the draft deals it (batch C1): the ordinal,
 * then the rank, the medallion and the foot that `dressSuitFace` lays around
 * the name and the card's body (`faceBody`). The face's caption is the hover
 * title as well, because the ink and the rank say the type and the rarity in a
 * colour and a shape, and the title says them in words. The `payoff` eyebrow
 * is not drawn: the foot names the deck and the caption says the rest.
 *
 * At module level, and exported, so the flair gallery can show the draft's own
 * card rather than a copy of it. The draft adds the deal and the click (`face`,
 * inside `show`).
 */
export function suitHandCard(option: OfferOption, suit: SuitFace, index: number): HTMLButtonElement {
  const button = document.createElement('button');
  button.className = 'offer-option';
  button.type = 'button';
  // The index the reducer is told, as on the emblem face.
  button.dataset.index = String(index);
  button.title = suit.caption;
  // The shortcut, made visible. The A3 card's CSS sets it on the foot's edge.
  button.append(element('span', 'offer-ordinal', String(index + 1)));
  dressSuitFace(button, suit, 'hand', [
    element('span', 'offer-option-title', option.title),
    ...faceBody(option),
  ]);
  return button;
}

export function createOfferCard(
  container: HTMLElement,
  options: OfferCardOptions = {},
): OfferCard {
  let choose: ((index: number) => void) | null = null;
  /** The pass's callback, held and dropped exactly as `choose` is. */
  let pass: (() => void) | null = null;
  /** The reroll's, held and dropped with them. */
  let again: ((currency: RerollCurrency) => void) | null = null;
  /** The Reform's, held and dropped with them. */
  let reform: (() => void) | null = null;
  /**
   * The offer being held, kept **whole** rather than re-derived on reopen.
   *
   * An offer is drawn once at the moment it opens (CLAUDE.md), and the cards
   * that came out of that draw are these. Re-asking the caller for them would
   * work today, because every generator reads the pending offer off the state
   * and nothing has been spent — and it would be one refactor away from a
   * redraw. Holding the array is the cheaper honesty.
   */
  let standing: {
    offer: Offer;
    onChoose: (index: number) => void;
    onPass?: () => void;
    onReroll?: (currency: RerollCurrency) => void;
    onReform?: () => void;
  } | null = null;
  let phase: OfferPhase = 'none';

  /** Runs the machine, does the DOM, and tells the caller where it landed. */
  function moveTo(event: OfferEvent): OfferPhase {
    phase = phaseAfter(phase, event);
    options.onPhase?.(phase);
    return phase;
  }
  /** The element focus should return to once the card is answered. */
  let restoreFocus: HTMLElement | null = null;
  /** The one timer that takes the backs off. Null whenever nothing is dealing. */
  let dealTimer: number | null = null;
  /**
   * The taken card's two loose ends: the timer that takes the sheet off after
   * the stamp has landed, and the canceller for the count itself.
   *
   * Both are cleared by `teardown`, which every ending goes through, so a
   * chained draft that replaces the sheet mid-count cannot leave a frame loop
   * running against a detached tree — the bug every animation in this interface
   * has already had once.
   */
  let exitTimer: number | null = null;
  let cancelStamp: (() => void) | null = null;
  /**
   * The hand on the table, as `offerSpread` needs to be asked about it. Kept so
   * a window resized *while* an offer is up is re-measured rather than left at
   * the size the spread was dealt at — the one screen a player cannot dismiss is
   * the last one that should be allowed to fall off the bottom of a shrunk
   * window.
   */
  let spreadOf: { count: number; shape: OfferShape | null; stacked: boolean } | null = null;
  /** The card the take button would take: the first until the player chooses another. */
  let chosen = 0;
  /**
   * True while the cards are turning over (`OFFER_REVEAL`). A press or a key
   * then turns every card up at once and does nothing else (`finishReveal`).
   */
  let revealing = false;
  /** A key whose keydown ended the reveal: its keyup is swallowed too, so it presses nothing. */
  let swallowKey: string | null = null;

  /**
   * Hands the stylesheet the spread's numbers and the count.
   *
   * The count is a custom property rather than a class because it is a
   * *quantity* — CSS reads it in the grid's `repeat()` — and the rest are
   * lengths and scales the arithmetic in `offerSpread` decided. Nothing here
   * draws; the `.offer-*` block (and the A3 card's, for `--offer-suit-scale`)
   * does all of it off these.
   */
  function applySpread(): void {
    if (!spreadOf) return;
    const stage = { width: window.innerWidth, height: window.innerHeight };
    if (spreadOf.shape !== null) {
      // A hand of drawn faces keeps their proportion (`dressedSpread`), and a
      // stacked hand stands its rows one under another (`stackedSpread`).
      const dressed = (spreadOf.stacked ? stackedSpread : dressedSpread)(spreadOf.count, stage, spreadOf.shape);
      container.style.setProperty('--offer-count', String(dressed.count));
      container.style.setProperty('--offer-sheet', `${dressed.sheet}px`);
      container.style.setProperty('--offer-card', `${dressed.card}px`);
      container.style.setProperty('--offer-card-height', `${dressed.height}px`);
      return;
    }
    const spread = offerSpread(spreadOf.count, stage);
    container.style.setProperty('--offer-count', String(spread.count));
    container.style.setProperty('--offer-sheet', `${spread.sheet}px`);
    container.style.setProperty('--offer-card', `${spread.card}px`);
    container.style.setProperty('--offer-card-height', `${spread.height}px`);
    container.style.setProperty('--offer-emblem', `${spread.emblem}px`);
    container.style.setProperty('--offer-scale', String(spread.scale));
    container.style.setProperty('--offer-suit-scale', String(spread.suitScale));
  }

  // Trim the picture windows together on hands with long rules. Keep a
  // scrollable sheet as a fallback on very small screens.
  function fitDraft(): void {
    if (!standing?.offer.kind) return;
    const sheet = container.querySelector<HTMLElement>('.offer-sheet');
    if (!sheet) return;
    sheet.style.removeProperty('--dh-trim');
    const overflow = sheet.scrollHeight - sheet.clientHeight;
    if (overflow > 0) sheet.style.setProperty('--dh-trim', (overflow + 1) + 'px');
  }

  function onResize(): void {
    if (container.hidden) return;
    applySpread();
    fitPictures();
    fitDraft();
  }

  /**
   * **A hand with picture windows stays on the screen** (the belief offer).
   * A window spans its card's width, so a card with one is taller than the
   * spread planned (`offerSpread` measures words, not pictures). If the sheet
   * would then scroll, every window in the hand is made smaller at once
   * (`data-picture="short"`, the Order face's word for the same step), so the
   * cards still read alike and the take button stays in view.
   *
   * A window is square, and its width does not change how the words wrap, so
   * a window that is narrower by the overflow makes every card shorter by the
   * overflow. That is the one measurement this takes, and the window never
   * goes below `PICTURE_MIN` of the card's width. Lengths are layout lengths
   * (`offsetWidth`, `scrollHeight`), which the sheet's opening movement does not
   * change. Run when the hand is dealt, when the fonts arrive and when the
   * window is resized.
   */
  function fitPictures(): void {
    const list = container.querySelector<HTMLElement>('.offer-options');
    const sheet = container.querySelector<HTMLElement>('.offer-sheet');
    const frame = list?.querySelector<HTMLElement>('.offer-picture') ?? null;
    if (list === null || sheet === null || frame === null) return;
    list.dataset.picture = 'full';
    list.style.removeProperty('--offer-picture');
    const over = sheet.scrollHeight - sheet.clientHeight;
    const side = frame.offsetWidth;
    if (over <= 0 || side === 0) return;
    const share = Math.max(PICTURE_MIN, (side - over - PICTURE_SLACK) / side);
    list.dataset.picture = 'short';
    list.style.setProperty('--offer-picture', `${Math.floor(share * 100)}%`);
  }

  /**
   * The hand is down: the backs come off and the flip class goes with them.
   *
   * Both, and in that order, because they are two different bits of state. The
   * class carries the animation and the `preserve-3d` context; the back is the
   * element that was covering the face. Leaving either behind is a visible bug
   * — a stuck `preserve-3d` costs a card its hover shadow, and a stuck back is
   * a card nobody can read.
   */
  function settleDeal(): void {
    for (const card of container.querySelectorAll<HTMLElement>('.offer-option.is-dealing')) {
      card.classList.remove('is-dealing');
      card.style.removeProperty('--deal-delay');
      card.style.removeProperty('--deal-turn');
    }
    for (const back of container.querySelectorAll('.card-back')) back.remove();
  }

  /**
   * **The reveal is over**: every card up, the buttons awake. Called by the
   * timer when the last card has turned, and at once by a press or a key during
   * the reveal (the board: "A click or a key before this turns every card up at
   * once and chooses nothing").
   */
  function finishReveal(): void {
    if (dealTimer !== null) {
      window.clearTimeout(dealTimer);
      dealTimer = null;
    }
    settleDeal();
    revealing = false;
    container.removeAttribute('data-revealing');
  }

  /**
   * A press anywhere on the sheet while the cards turn: they all turn up, and
   * the press goes no further, so it neither chooses a card nor reaches a
   * button. Bound in the capturing phase on the overlay, which is before any
   * card or button sees it.
   */
  function onRevealPress(event: Event): void {
    if (!revealing || container.querySelector('dialog[open]')) return;
    event.preventDefault();
    event.stopPropagation();
    finishReveal();
  }

  /**
   * **Chooses a card**, which is not taking it (Quiet Table, build stage 2: the
   * great person sheet, with the choice confirmed by the take button). The
   * chosen card rises and wears the gilt ring, and the take button names it.
   */
  function chooseCard(index: number): void {
    const option = standing?.offer.options[index];
    if (standing === null || option === undefined) return;
    chosen = index;
    for (const card of container.querySelectorAll<HTMLElement>('.offer-option')) {
      const on = card.dataset.index === String(index);
      card.classList.toggle('is-chosen', on);
      card.setAttribute('aria-pressed', String(on));
    }
    const button = container.querySelector<HTMLButtonElement>('.offer-take');
    if (button) button.textContent = takeLabel(standing.offer.takeVerb, option.title);
  }

  /**
   * Takes the sheet off the screen. The DOM half of both endings, and of the
   * hiding — what differs between them is what is *kept*, which is `standing`
   * and the phase, and neither is touched here.
   */
  function teardown(): void {
    if (dealTimer !== null) {
      window.clearTimeout(dealTimer);
      dealTimer = null;
    }
    if (exitTimer !== null) {
      window.clearTimeout(exitTimer);
      exitTimer = null;
    }
    cancelStamp?.();
    cancelStamp = null;
    revealing = false;
    swallowKey = null;
    container.hidden = true;
    container.removeAttribute('data-weight');
    container.removeAttribute('data-settled');
    container.removeAttribute('data-revealing');
    container.replaceChildren();
    spreadOf = null;
    if (restoreFocus && document.contains(restoreFocus)) restoreFocus.focus();
    restoreFocus = null;
  }

  function clear(): void {
    teardown();
    standing = null;
    choose = null;
    pass = null;
    again = null;
    reform = null;
    moveTo('clear');
  }

  /**
   * Puts the sheet away and keeps the offer. **Nothing is spent** — see the
   * module docblock — so `standing` and `choose` both survive and `reopen` deals
   * the very same array back.
   */
  function viewMap(): boolean {
    if (phase !== 'shown') return false;
    teardown();
    moveTo('viewMap');
    return true;
  }

  function reopen(): void {
    if (standing === null) return;
    // Through `show`, so the spread is re-measured against the window as it is
    // *now*: a player who looked at the map may well have resized on the way.
    show(standing.offer, standing.onChoose, standing.onPass, standing.onReroll, standing.onReform);
  }

  /**
   * The pick, and the one place the interface's timing and the reducer's part
   * company **on purpose**.
   *
   * The command is dispatched immediately — the callback runs on this tick, as
   * it always has, and nothing about the simulation's timing changes. What is
   * delayed is only the *visual exit*: the taken card's stamp is weighed in
   * front of the player (`playCardStamp`), the cards that were passed over fall
   * away, and the sheet comes off two seconds later. A pick whose card carries
   * no stamp behaves exactly as it did before, down to the frame.
   *
   * The reveal is abandoned rather than defended if the callback deals another
   * offer: `show` cancels the exit and replaces the sheet, which is the honest
   * behaviour — the next question is more interesting than the last answer's
   * flourish.
   */
  function take(index: number): void {
    // Taken already: a second press of the take button while the figure lands
    // must not take the sheet down early.
    if (choose === null) return;
    const callback = choose;
    const option = standing?.offer.options[index];
    const stamp = option?.stamp;
    const card = container.querySelector<HTMLElement>(`.offer-option[data-index="${index}"]`);
    const stampNode = card?.querySelector<HTMLElement>('.card-stamp') ?? null;
    // Cleared *before* the callback, so a handler that re-opens a card (a second
    // ruin claimed by the same march) is not immediately torn down by this one.
    standing = null;
    choose = null;
    pass = null;
    again = null;
    reform = null;
    if (stamp === undefined || stampNode === null || stampIsEmpty(stamp)) {
      teardown();
      moveTo('take');
      callback?.(index);
      return;
    }
    // The hand settles: the taken card holds the light, the rest fall away.
    settleDeal();
    for (const other of container.querySelectorAll<HTMLElement>('.offer-option')) {
      other.classList.add(other === card ? 'is-taken' : 'is-passed');
      (other as HTMLButtonElement).disabled = true;
    }
    // The answers sleep while the figure lands: the offer is already spent.
    for (const answer of container.querySelectorAll<HTMLButtonElement>('.offer-foot button')) answer.disabled = true;
    container.dataset.settled = 'true';
    cancelStamp = playCardStamp(stampNode, stamp);
    exitTimer = window.setTimeout(() => {
      exitTimer = null;
      teardown();
    }, STAMP_TIMING.exitMs);
    moveTo('take');
    callback?.(index);
  }

  /**
   * The pass, and it is `take`'s sibling rather than `viewMap`'s.
   *
   * **It spends the offer.** `standing` and `pass` are dropped, the phase moves
   * to the same place a pick moves it to, and the caller dispatches a command —
   * everything View map deliberately does not do. There is no stamp and no
   * settle animation: nothing was taken, so there is no card to weigh, and the
   * sheet simply comes off before the callback runs.
   *
   * Cleared before the callback for `take`'s reason: a handler that deals the
   * next offer on this tick must not be torn down by the one it replaced.
   */
  function skip(callback: (() => void) | null): void {
    if (callback === null) return;
    standing = null;
    choose = null;
    pass = null;
    again = null;
    reform = null;
    teardown();
    moveTo('take');
    callback();
  }

  /**
   * The reroll, and it is `skip`'s sibling rather than `viewMap`'s.
   *
   * **It spends the offer**, exactly as a pass does — the hand goes back in the
   * bag and the price is paid — and what makes it look different to the player
   * is only what the caller does next: it dispatches the command and then shows
   * the *new* hand, which arrives here as an ordinary `show` and re-deals the
   * cards with the whole ceremony. Nothing is held over between the two, which
   * is why this clears everything the way a pass does.
   *
   * Cleared before the callback for `take`'s reason: the handler deals the next
   * hand on this tick and must not be torn down by the one it replaced.
   */
  function reroll(currency: RerollCurrency): void {
    const callback = again;
    if (callback === null) return;
    standing = null;
    choose = null;
    pass = null;
    again = null;
    reform = null;
    teardown();
    moveTo('take');
    callback(currency);
  }

  /**
   * The keyboard (Quiet Table, build stage 2): a number key **chooses** the
   * card with that ordinal and puts the keyboard on it; Space chooses the card
   * the keyboard is on (the button's own press); **Enter takes it**, as Enter
   * took a card before. The take button takes the chosen card. Escape is View
   * map. During the reveal any other key only turns the cards up.
   */
  function onKeyDown(event: KeyboardEvent): void {
    if (container.hidden || container.querySelector('dialog[open]')) return;
    // A key during the reveal turns every card up and does nothing else, so it
    // can never also choose or take one. Its keyup is swallowed too, because a
    // button presses on Space's keyup. Escape still puts the sheet away, which
    // chooses nothing either.
    if (revealing && event.key !== 'Escape' && !MODIFIER_KEYS.has(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      swallowKey = event.key;
      finishReveal();
      return;
    }
    // Escape is "let me look first", never "throw it away" — see the module
    // docblock. Swallowed either way, so it cannot also reach the board's own
    // Escape and close a panel behind the sheet.
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      viewMap();
      return;
    }
    const digit = Number.parseInt(event.key, 10);
    if (Number.isInteger(digit) && digit >= 1) {
      // By the index the card *carries*, never by its position in the DOM: the
      // reducer is told an index into the offer, and a shortcut counted off the
      // laid-out row is a shortcut that picks the card next to the one the
      // ordinal names the first time a layout puts one somewhere else.
      const button = container.querySelector<HTMLButtonElement>(
        `.offer-option[data-index="${digit - 1}"]`,
      );
      if (button && !button.disabled) {
        event.preventDefault();
        event.stopPropagation();
        chooseCard(digit - 1);
        button.focus();
      }
      return;
    }
    // Enter on a card takes that card, in one key.
    if (event.key === 'Enter') {
      const card = event.target instanceof HTMLElement ? event.target.closest('.offer-option') : null;
      if (card instanceof HTMLButtonElement && container.contains(card) && !card.disabled) {
        event.preventDefault();
        event.stopPropagation();
        take(Number(card.dataset.index));
        return;
      }
    }
    // Tab is left alone so the options cycle normally; everything else is
    // swallowed so a stray hotkey cannot drive the board behind a modal.
    if (event.key !== 'Tab') event.stopPropagation();
  }

  function show(
    offer: Offer,
    onChoose: (index: number) => void,
    onPass?: () => void,
    onReroll?: (currency: RerollCurrency) => void,
    onReform?: () => void,
  ): void {
    // A sheet still holding a landed stamp is on its way out; the next question
    // replaces it now rather than being drawn under a timer that will then take
    // the new card away with the old one.
    if (exitTimer !== null) {
      window.clearTimeout(exitTimer);
      exitTimer = null;
    }
    if (dealTimer !== null) {
      window.clearTimeout(dealTimer);
      dealTimer = null;
    }
    cancelStamp?.();
    cancelStamp = null;
    revealing = false;
    swallowKey = null;
    container.removeAttribute('data-settled');
    container.removeAttribute('data-revealing');
    restoreFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    choose = onChoose;
    pass = onPass ?? null;
    again = onReroll ?? null;
    reform = onReform ?? null;
    // Held from here until it is taken or a new game clears it — through View
    // map and back, which is the whole point of keeping it. The two optional
    // halves are set only when given, so an offer with neither serialises into
    // the same shape it always did.
    standing = { offer, onChoose };
    if (onPass !== undefined) standing.onPass = onPass;
    if (onReroll !== undefined) standing.onReroll = onReroll;
    if (onReform !== undefined) standing.onReform = onReform;
    chosen = 0;
    container.replaceChildren();

    container.classList.toggle('dh-offer', offer.kind !== undefined);
    if (offer.kind !== undefined) {
      container.dataset.kind = offer.kind;
      container.dataset.size = String(offer.options.length);
      container.setAttribute('aria-label', offer.title);
    }
    const sheet = element('div', 'offer-sheet');
    /**
     * **The quiet head** (Quiet Table, build stage 2; the great person board's
     * head, which the user approved as "great"): the title and the offer's
     * facts on one line, ruled off by the kit's ink rule over a gilt hairline,
     * the promise that nothing is spent, and the ×. The × is View map, never a
     * close: it puts the sheet away and keeps the offer (`viewMap`), and Escape
     * does the same.
     */
    const head = element('header', 'offer-head');
    const titles = element('div', 'offer-head-titles');
    titles.append(
      element('h2', 'offer-title', offer.title),
      element('p', 'eyebrow offer-eyebrow', offer.eyebrow),
    );
    if (offer.kind && offer.note) titles.append(element('p', 'dh-advice', offer.note));
    head.append(titles, element('p', 'offer-head-hint', OFFER_WORDS.waits));
    const look = document.createElement('button');
    look.className = 'statecraft-close offer-look';
    look.type = 'button';
    look.textContent = '×';
    look.setAttribute('aria-label', OFFER_WORDS.viewMap);
    look.setAttribute('aria-keyshortcuts', 'Escape');
    look.title = OFFER_WORDS.viewMapTitle;
    look.addEventListener('click', () => {
      viewMap();
    });
    head.append(look);
    sheet.append(head);
    // A note for the choice stands in the foot when the foot's left is free
    // (the government board's sentence beside its button), and under the head
    // when the reroll holds that place.
    const noteAtFoot = !offer.kind && offer.note !== undefined && offer.reroll === undefined;
    if (!offer.kind && offer.note !== undefined && !noteAtFoot) sheet.append(element('p', 'offer-lede', offer.note));
    // Why the hand is wider than the table deals, in the register the rest of
    // the interface states a source in: one small line per card that widened it.
    // Silent at the base size, which is the common case and wants no furniture.
    if (offer.widening !== undefined && offer.widening.length > 0) {
      const widening = element('p', 'offer-widening');
      for (const line of offer.widening) widening.append(element('span', 'offer-widening-line', line));
      sheet.append(widening);
    }
    // The frame is a data attribute on the overlay, so the weight is one CSS
    // rule and this component still knows nothing about what is being offered.
    if (offer.weight === undefined) container.removeAttribute('data-weight');
    else container.setAttribute('data-weight', offer.weight);

    const list = element('div', 'offer-options');

    /**
     * A **tarot** offer is one whose cards carry an emblem — the votive deck,
     * the Doctrines and the government triple.
     *
     * The distinction is the whole of how the two dressings stay one component.
     * A card with an emblem is a card from a deck: it wears the tall
     * five-by-eight frame, its type goes up top in the mono eyebrow, and the
     * drawing is the middle of it. A discovery's card has no deck and no line —
     * "the stones remember" is a thing that happened, not a thing that was
     * printed — so it keeps the plain face it has always had, name first. One
     * flag, read off the options themselves rather than declared by the caller,
     * because a caller that had to remember it is a caller that will forget.
     *
     * Every draft of every card class is dealt as a card (the ruling of
     * 2026-09-05), so an A3 face counts, and so does a government's chair mix,
     * which stands where its emblem stood, and the belief offer's picture
     * window.
     *
     * **A drawn face is a third dressing** (Quiet Table, build stage 2): the
     * Order draft's engraved cards and the great person cards keep their own
     * proportion and are laid out by `dressedSpread`.
     */
    const dressed = offer.options.some((option) => option.dress !== undefined);
    const tarot =
      !dressed &&
      offer.options.some(
        (option) =>
          option.emblem !== undefined ||
          option.picture !== undefined ||
          option.suit !== undefined ||
          option.chairs !== undefined,
      );
    // A stacked hand (the government banners) is a column of rows.
    const stacked = dressed && offer.stacked === true;
    if (dressed) {
      list.dataset.face = 'dressed';
      sheet.classList.add('is-dressed');
      if (stacked) {
        list.dataset.stack = 'true';
        sheet.classList.add('is-stacked');
      }
    } else if (tarot) list.dataset.face = 'tarot';

    /**
     * Is this hand *dealt*, or does it simply appear?
     *
     * A deck's cards are dealt face-down and turned over, one by one
     * (`OFFER_REVEAL`); an occasion's card is not a card from a deck at all and
     * has no back.
     *
     * Motion off means the hand is face-up on the first frame: no back is built
     * at all, which is stronger than an animation that finishes instantly,
     * because there is then no moment where the face is hidden behind anything.
     */
    const dealing = (tarot || dressed) && wantsMotion();
    /** The drawn faces' fits, run once the sheet is on the page. */
    const fits: (() => void)[] = [];
    /** The drawn faces, for the hand's own fit (`Offer.fitHand`). */
    const drawnFaces: HTMLElement[] = [];

    /**
     * One card, dealt: the face, then the deal and the click.
     *
     * A drawn face comes from the caller (`dressedCard`), an Order's A3 option
     * from `suitHandCard`, and every other card wears the emblem face
     * (`emblemCard`). A click **chooses** the card; the take button and Enter
     * take it.
     */
    function face(option: OfferOption, index: number): HTMLButtonElement {
      const button =
        option.dress !== undefined
          ? dressedCard(option, index, option.dress)
          : option.suit !== undefined
            ? suitHandCard(option, option.suit, index)
            : emblemCard(option, index);
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-keyshortcuts', String(index + 1));
      // The back goes on last, so it is the last child and covers the face.
      // Each card waits its own turn: the hold, then one card after another
      // (`revealDelay`).
      if (dealing) {
        button.classList.add('is-dealing');
        button.style.setProperty('--deal-delay', `${revealDelay(index)}ms`);
        button.style.setProperty('--deal-turn', `${OFFER_REVEAL.turnMs}ms`);
        button.append((offer.back ?? cardBack)());
      }
      // A widened hand may extend past the edge on a small screen.
      if (offer.kind) {
        button.addEventListener('focus', () => {
          if (list.scrollWidth > list.clientWidth) button.scrollIntoView({ inline: 'center', block: 'nearest' });
        });
      }
      button.addEventListener('click', () => chooseCard(index));
      return button;
    }

    /**
     * **A face the caller drew** (`OfferOption.dress`), in the card's button.
     * The small lines the face does not draw go in its seat, in the order the
     * emblem face prints them: a commission's counter, a Scaler's value, a
     * warning, the stamp's seat. A charter's slip of the star chart hangs
     * under the face, where its "Opened" stamp lands on the pick.
     */
    function dressedCard(option: OfferOption, index: number, dress: () => DressedFace): HTMLButtonElement {
      const button = document.createElement('button');
      button.className = 'offer-option is-dressed';
      button.type = 'button';
      // The index the reducer is told, as on the other faces.
      button.dataset.index = String(index);
      if (option.lineName !== undefined) button.title = option.lineName;
      const drawn = dress();
      button.append(drawn.face);
      drawnFaces.push(drawn.face);
      if (option.progress !== undefined && option.progress.length > 0) {
        drawn.seat.append(goalCounterNode(option.progress));
      }
      if (option.scaler !== undefined) drawn.seat.append(scalerFigureNode(option.scaler));
      if (option.warning !== undefined) drawn.seat.append(element('span', 'offer-warning', option.warning));
      const stampOnSlip = option.slip !== undefined && option.stamp?.opened !== undefined;
      if (option.stamp !== undefined && !stampIsEmpty(option.stamp) && !stampOnSlip) {
        drawn.seat.append(cardStampNode());
      }
      if (option.slip !== undefined) {
        button.append(offerSlipNode(option.slip, stampOnSlip ? cardStampNode() : null));
      }
      if (drawn.fit !== undefined) fits.push(drawn.fit);
      return button;
    }

    /**
     * The emblem face, top to bottom: the ordinal, the type in the mono
     * eyebrow, the emblem, the name, what it does, and the flavour at the foot.
     *
     * The order is the reading order *and* the accessible order — a card
     * announces as "1, military order, Blooded Spears, +3 combat against
     * barbarians" — which is why the eyebrow is a real element in the flow
     * rather than an absolutely-positioned decoration. On a plain face the
     * eyebrow is a payoff instead ("+20⚙ to Uruk"), which belongs *after* the
     * name it is the price of, so the two swap.
     */
    function emblemCard(option: OfferOption, index: number): HTMLButtonElement {
      const button = document.createElement('button');
      button.className = 'offer-option';
      button.type = 'button';
      // The accent and the emblem are the two halves of "this card belongs to a
      // line". Both are optional and both fail quietly to the neutral face.
      if (option.line !== undefined) button.dataset.line = option.line;
      if (option.lineName !== undefined) button.title = option.lineName;
      // The index the reducer is told, kept on the element so the digit
      // shortcuts below can stay right whatever order the cards are laid in.
      button.dataset.index = String(index);
      // The ordinal is the keyboard shortcut made visible, and it is a real part
      // of the card rather than a hint: a player who has seen three offers picks
      // by number without reading.
      button.append(element('span', 'offer-ordinal', String(index + 1)));
      if (tarot) button.append(element('span', 'offer-payoff', option.payoff));
      if (option.picture !== undefined) {
        // The caller's picture window, in a frame this component sizes: the
        // card's width, or shorter for the whole hand (`fitPictures`).
        const frame = element('span', 'offer-picture');
        frame.append(option.picture());
        button.append(frame);
      } else if (option.emblem !== undefined) {
        const emblem = element('span', 'offer-emblem');
        emblem.setAttribute('aria-hidden', 'true');
        emblem.style.setProperty('--line-mark', option.emblem);
        button.append(emblem);
      } else if (option.chairs !== undefined) {
        button.append(offerChairsNode(option.chairs));
      }
      button.append(element('span', 'offer-option-title', option.title));
      if (!tarot) button.append(element('span', 'offer-payoff', option.payoff));
      button.append(...faceBody(option));
      return button;
    }

    // One row, every card in the offer's own order.
    spreadOf = {
      count: Math.max(1, offer.options.length),
      shape: dressed ? (offer.shape ?? { width: 220, ratio: 1.23 }) : null,
      stacked,
    };
    applySpread();
    const row = element('div', 'offer-row');
    offer.options.forEach((option, index) => row.append(face(option, index)));
    list.append(row);
    sheet.append(list);

    /**
     * **The answers that are not cards**: ask again, pass, and take (Quiet
     * Table, build stage 2; the board's foot). The reroll stands at the left
     * with what the bank holds beside it; Pass and Take stand at the right, and
     * Take is the primary, at the bottom right, naming the chosen card.
     *
     * They are still the house's own `.btn` (the user, 2026-09-07, ruling r:
     * *"fully featured, decorated buttons"*), each with its mark. The reroll's
     * price is on its face; the fold that made it, and what a pass does and
     * leans the next hand to, are each button's `title`, so a greyed reroll
     * still answers "why not" on hover with the reducer's own words.
     */
    function answer(
      spec: { label: string; figure: string; note: string; disabled?: boolean },
      className: string,
      glyph: string,
      showFigure: boolean,
      onPress: () => void,
    ): HTMLButtonElement {
      const button = document.createElement('button');
      button.className = `btn offer-answer ${className}`;
      button.type = 'button';
      // The mark, set rather than drawn — `textContent` and not `element`'s
      // writer, so a character standing for the *answer* is never taken for a
      // yield's glyph. Hidden from the reading: the label says the word.
      const mark = element('span', 'offer-answer-glyph');
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = glyph;
      button.append(mark);
      button.append(element('span', 'offer-answer-label', spec.label));
      // The figure goes through the yield printer like every other composed
      // figure that reaches the DOM (`setYieldText`, via `element`), so a faith
      // price wears the drawn mark rather than a glyph the font decides about.
      if (showFigure) button.append(element('span', 'offer-answer-figure', spec.figure));
      button.title = showFigure ? spec.note : `${spec.figure}. ${spec.note}`;
      button.disabled = spec.disabled === true;
      button.addEventListener('click', onPress);
      return button;
    }

    const foot = element('div', 'offer-foot');
    const left = element('div', 'offer-foot-left');
    if (offer.reroll !== undefined) {
      left.append(answer(offer.reroll, 'offer-answer-reroll', REROLL_MARK, true, () => reroll('faith')));
      // What the bank holds, or, on a greyed reroll, why it cannot be pressed:
      // a lack, so it is said in the wanting voice.
      const greyed = offer.reroll.disabled === true;
      const line = greyed ? offer.reroll.note : offer.reroll.purse;
      if (line !== undefined && line !== '') {
        left.append(element('p', greyed ? 'offer-purse wanting' : 'offer-purse', line));
      }
    } else if (noteAtFoot) {
      left.append(element('p', 'offer-foot-note', offer.note!));
    }
    if (offer.goldReroll) {
      left.append(answer(offer.goldReroll, 'offer-answer-reroll', REROLL_MARK, true, () => reroll('gold')));
    }
    const right = element('div', 'offer-foot-right');
    if (offer.reform !== undefined) {
      const { cost, price } = offer.reform;
      const button = answer({ ...offer.reform, figure: '' }, 'offer-answer-reform', REFORM_MARK, false, () => skip(reform));
      if (cost !== undefined) {
        const line = element('span', 'offer-answer-price', 'costs ');
        line.append(element('span', 'offer-answer-num', cost), ' culture');
        button.append(line);
      } else if (price !== undefined) {
        // Words in the interface face and figures in the number face, as
        // `docs/art-pass.md` asks of every control.
        const line = element('span', 'offer-answer-price', 'next draft ');
        line.append(element('span', 'offer-answer-num', price.after), ', now ', element('span', 'offer-answer-num', price.now));
        button.append(line);
      }
      right.append(button);
    }
    if (offer.pass !== undefined) {
      right.append(answer(offer.pass, 'offer-answer-pass', PASS_MARK, false, () => skip(pass)));
    }
    const takeButton = document.createElement('button');
    takeButton.className = 'btn btn-primary offer-take';
    takeButton.type = 'button';
    takeButton.addEventListener('click', () => take(chosen));
    right.append(takeButton);
    foot.append(left, right);
    sheet.append(foot);
    container.append(sheet);
    container.hidden = false;
    moveTo('show');
    // The first card is chosen, as the board draws it, and the take button
    // names it.
    chooseCard(0);

    // The drawn faces fit their words, and a hand with picture windows fits
    // the screen, now that they are on the page, and again once the card fonts
    // have loaded.
    const fitAll = (): void => {
      for (const fit of fits) fit();
      offer.fitHand?.(drawnFaces);
      fitDraft();
      fitPictures();
    };
    fitAll();
    const pictured = offer.options.some((option) => option.picture !== undefined);
    if (drawnFaces.length > 0 || pictured) {
      void document.fonts?.ready.then(() => {
        if (standing?.offer === offer) fitAll();
      });
    }

    // **The reveal** (`OFFER_REVEAL`): the cards wait face down, then turn over
    // one by one; the buttons wake when the last is up. A press or a key before
    // then turns them all up and does nothing else (`onRevealPress`,
    // `onKeyDown`).
    //
    // A timer rather than an `animationend` listener per card, for one reason:
    // a card whose animation never runs — an element hidden by an ancestor, a
    // browser that dropped the frame, a tab in the background when the offer
    // opened — never fires the event, and a back that is never taken down is a
    // card a player cannot read. The timer fires whatever happened. It is also
    // cancelled by `clear`, so a card taken down mid-deal leaves nothing behind
    // to run against a detached tree.
    if (dealing) {
      revealing = true;
      container.dataset.revealing = 'true';
      dealTimer = window.setTimeout(() => {
        dealTimer = null;
        finishReveal();
      }, revealEndsAt(offer.options.length) + 40);
    }

    // The first option takes focus, so the card is answerable from the keyboard
    // the instant it appears and a screen reader is put inside it rather than
    // left on whatever the player last clicked.
    list.querySelector<HTMLButtonElement>('.offer-option')?.focus();
  }

  /** The keyup of a key that ended the reveal, swallowed. See `onKeyDown`. */
  function onKeyUp(event: KeyboardEvent): void {
    if (swallowKey === null || event.key !== swallowKey) return;
    swallowKey = null;
    event.preventDefault();
    event.stopPropagation();
  }

  // Capturing, so the card sees a key before the board's own handlers do. That
  // is what makes it modal in practice: `controls.ts` binds on the window too.
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('resize', onResize);
  // A press during the reveal, caught before any card or button sees it.
  container.addEventListener('click', onRevealPress, true);

  return {
    show,
    get isOpen(): boolean {
      return !container.hidden;
    },
    get isPending(): boolean {
      return phase !== 'none';
    },
    viewMap,
    reopen,
    clear,
    dispose(): void {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('resize', onResize);
      container.removeEventListener('click', onRevealPress, true);
      clear();
    },
  };
}

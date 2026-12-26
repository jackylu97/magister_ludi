/**
 * **The Ledger's fold** — an empire's banked yields, split by who earned them
 * (`src/ui/ledgerScreen.ts`'s band 1, lifted into the simulation by batch G2).
 *
 * Why it moved
 * ------------
 * It was a *screen's* arithmetic until the wager deck asked for it. Half the
 * deck's competency checks are a Ledger class read as a number — "everything
 * your caravans paid this age", "what the buildings of your realm pay in one
 * turn", "everything your great people pay you" — and §3 of `docs/wager.md` is
 * explicit that a wager may only ask *readings the Ledger already prints*. A
 * rule that reads a screen is not a rule, so the classification came down here
 * and the sheet kept the drawing.
 *
 * Nothing about the arithmetic changed in the move. `ledgerScreen.ts` re-exports
 * every name it used to publish, so the Ledger, the Statecraft ceremony and the
 * tests that pin them all read exactly the figures they read before.
 *
 * What it is
 * ----------
 * `explainLedger(state, playerId)` answers one row per voice: the empire's own
 * banked figure for that voice, and the eight classes it is shared between. The
 * two shares are the whole of the difficulty and both are stated where they are
 * taken — the **flats** go to whoever paid them (every `CityYieldLine` carries
 * its class, decided once in `ledgerClass.ts`), and the **gain** the two stages
 * added goes to whoever supplied the percentages (`percentWeights` +
 * `shareGain`, the ruling of 2026-09-07).
 *
 * `ledgerBagOfCity` is the same fold for **one** town, and it is exported for
 * the one caller that wants a town rather than a realm: The Worked Land reads
 * what the land around the seat of government pays. `explainLedger` is written
 * over it, so there is one classification and not two.
 *
 * The deck, per card, and the lifetime tally (batch S2)
 * ---------------------------------------------------
 * `explainDeckLedger` is the statecraft class of the fold above **split by the
 * card that paid it** — one line a card, six voices each, and the six sums of
 * those lines are `explainLedger`'s deck figures exactly (the test pins it voice
 * by voice). It is the same two shares taken one level down: a town's deck flats
 * go to the cards whose lines they are, the deck's share of the town's gain is
 * shared again among the deck's own percentages, and the rounding is
 * `shareOut` over the deck's already-rounded figure so the cards add to the
 * class as the classes add to the town.
 *
 * `recordDeckTally` is the one **writer** in this file, and the one place
 * `PlayerStatecraft.yieldTallies` is written: once a turn, at the head of the
 * `collectYields` phase (`turn.ts`), it adds that reading to each card's
 * lifetime row. Read at the head of the phase rather than inside the banks
 * because the reading is the Ledger's own memo — what the sheet said the deck
 * paid this turn — and the layering forbids the yields chain from importing the
 * readings; the one thing that can separate that figure from the banked one is
 * a citizen `collectYields` re-seats at its top, and the sheet is on the same
 * side of that line as the tally. The docblock on `CardYieldTally` (`draft.ts`)
 * says why the rows are per card.
 *
 * The religion, per source (batch UX8b)
 * -------------------------------------
 * `explainReligionLedger` is the Religion class split the same way, by the deck
 * ledger's arithmetic generalised to any class (`classLinesOfCity`): each god,
 * follower and enhancer belief, each rite a town is keeping and each
 * consecration under its card, and each religion's founder's share under the
 * religion (`EmpireYieldLine.founderShare`). Its six sums are `explainLedger`'s
 * religion figures. `explainFaithLedger` is the faith screen's headline: the
 * Ledger's faith row with the Religion class opened into those sources and
 * every other class kept whole, folding to the top bar's faith figure.
 * `explainReligionLedgerByPlace` is the same split with each source's figure
 * broken down by town (batch UX10), and `religionLinesOfCity` is one town's
 * part of it, so the faith screen's two tabs quote one figure for a town.
 *
 * The Ledger screen's ten headings (2026-11-27)
 * ---------------------------------------------
 * `explainLedgerSheet` is what the Ledger screen and the top bar's yield cards
 * print: the eight classes with the land split into the land and resources,
 * the deck into government and Orders, `other` into happiness, authority and other, and
 * the three upkeep bills taken out as costs. Fifteen lines that add up to
 * `explainLedger`'s totals
 * (`foldLedgerSheet`). The classes themselves do not change.
 *
 * A leaf above the readings, deliberately: this module imports the empire's
 * reading, the town's own list, the meters, the renown list and the class
 * vocabulary, and **nothing imports it back**. `wagers.ts`, `score.ts`, `turn.ts` (the writer's one caller) and
 * `ledgerScreen.ts` are its readers.
 */

import { type CityYields, emptyCityYields } from './cities';
import { type LedgerClass, LEDGER_CLASSES, classifyCard } from './ledgerClass';
import { buildingOpensChairs } from './statecraft/council';
import { oneOfAKind } from './statecraft/evaluator';
import { isBuildingId, isWonder, type BuildingId } from './buildingData';
import { type TownReading, readEmpire, readEmpirePercents, readMeter } from './readings';
import { type MeterContribution, type MeterId, meterCardShares } from './meters';
import { explainRenownByTown } from './renown';
import { CITY_YIELD_KEYS, resourceDef, type ResourceId, type CityYieldKey } from './resourceData';
import { type City, type GameState, type ReligionId, realPlayers } from './state';
import { type CardId, type OrderId, isDoctrineId, isGovernmentId, orderDef } from './statecraftData';
import { techDef } from './techData';
import type { EmpireYieldLine } from './yields/empire';
import {
  productionModifiers,
  type CityReading,
  type CityYieldLine,
  type CityYieldPercent,
  type ProductionModifier,
} from './yields/town';

/** The six voices, in the order every surface prints them. */
const VOICES: readonly CityYieldKey[] = CITY_YIELD_KEYS;

/** A bag of six voices per class — the shape band 1 is folded into. */
export type LedgerBag = Record<LedgerClass, CityYields>;

export function emptyLedgerBag(): LedgerBag {
  return {
    tiles: emptyCityYields(),
    buildings: emptyCityYields(),
    deck: emptyCityYields(),
    religion: emptyCityYields(),
    people: emptyCityYields(),
    trade: emptyCityYields(),
    wonders: emptyCityYields(),
    other: emptyCityYields(),
  };
}

/**
 * The four standing lines of `explainEmpireGold`, keyed by the head of the label
 * — everything before the ` · count` tail, which is the only handle
 * `TradeGoldLine` offers.
 *
 * A connection and the roads it runs on are **trade**; a garrison's wages are
 * nobody's building and nobody's ground, so the army is **other**; an
 * institution's bill is charged back against the **buildings** whose lines pay
 * for it, which is the reading that makes a building's slice its *net* worth
 * rather than its gross.
 *
 * A luxury's share of the connection gold (spices' Æra III) is a fifth line with
 * a resource's own label and no fixed head, so it falls through to **the land**
 * — which is where a seam's coin belongs and is why the fallback is that rather
 * than "other".
 */
export const EMPIRE_GOLD_CLASS: Record<string, LedgerClass> = {
  'Connected towns': 'trade',
  'Trading posts abroad': 'trade',
  'Road maintenance': 'trade',
  'Unit maintenance': 'other',
  'Building maintenance': 'buildings',
};

export function classifyEmpireGold(source: string): LedgerClass {
  const head = source.split(' · ')[0] ?? '';
  return EMPIRE_GOLD_CLASS[head] ?? 'tiles';
}

/**
 * Which class one **empire-scale** line belongs to — the same question the town
 * half answers four ways, asked once off the line's own `origin`.
 *
 * A luxury's empire signature is the land's, a caravan abroad is trade's, the
 * treasury's ledger splits by the head of its label (`classifyEmpireGold`), and
 * a card's empire payout goes to the card.
 *
 * **The empire stage is `other`**, and that is the town half's own answer
 * arrived at by a shorter road: the only percentages standing at the empire's
 * scale are the two meter tiers and the arrears, `classifyPercent` files both
 * under `other`, and so `shareGain` over these weights would hand the whole
 * figure to `other` in any case.
 *
 * **A religion's founder's share is religion's** by its own source
 * (`EmpireYieldLine.founderShare`, batch UX8b), asked before the card: the
 * share is no card's clause, and the card it carries only fills the field.
 */
export function classifyEmpireLine(line: EmpireYieldLine): LedgerClass {
  switch (line.origin) {
    case 'resource':
      return 'tiles';
    case 'route':
    case 'alliance':
      return 'trade';
    case 'mission':
      return 'religion';
    case 'gold':
      return line.card === undefined ? classifyEmpireGold(line.source) : classifyCard(line.card);
    case 'card':
    case 'share':
      if (line.founderShare !== undefined) return 'religion';
      return line.card === undefined ? 'other' : classifyCard(line.card);
    case 'stage':
      return 'other';
  }
}

/**
 * Which class **supplied a percentage**, off the line's own markers.
 *
 * The four handles a percentage can carry, in precedence, and the precedence is
 * the specific-before-general one every classifier here keeps: a card's
 * percentage is its own class (a building's own `percentYields` clause reaches
 * this list as a card, so the stones are split by `isWonder` inside
 * `classifyCard`); a `ProductionModifier`'s building is the stones; a seam's is
 * the land; and nothing at all is **other** — a meter tier and the arrears, both
 * of which are the empire leaning on every town at once.
 */
export function classifyPercent(line: CityYieldPercent | ProductionModifier): LedgerClass {
  if (line.card !== undefined) return classifyCard(line.card);
  if ('building' in line && line.building !== undefined) {
    return isWonder(line.building) ? 'wonders' : 'buildings';
  }
  if (line.resource !== undefined) return 'tiles';
  return 'other';
}

/** One percentage standing on one voice of one town, and who put it there. */
export interface PercentWeight {
  into: LedgerClass;
  /** Signed whole percent, exactly as the line carries it. */
  percent: number;
}

/**
 * **Every percentage standing on one voice of one town**, classified — the
 * weights the multiplied gain is shared over.
 *
 * Two lists, because Entry XVII's staging is fed from two places and this has to
 * be the same set of lines `foldCity` actually multiplied by: `quote.percents`
 * (both stages at once — the stage decides *when* a line applies and this asks
 * only *who supplied it*), and `productionModifiers` for production alone, since
 * a barracks' hammers behind whatever is at the front of the queue never pass
 * through the card evaluator at all.
 */
export function percentWeights(
  state: GameState,
  city: City,
  quote: CityReading,
  key: CityYieldKey,
  percents = percentLines(state, city, quote, key),
): PercentWeight[] {
  return percents.map((line) => ({
    into: classifyPercent(line),
    percent: line.percent,
  }));
}

/**
 * The lines behind `percentWeights`, unclassified — the two lists as they stand,
 * so the per-card split (`deckLinesOfCity`) can ask *which card* supplied a
 * percentage off the same set of lines the class split was taken over, rather
 * than walking the two lists a second way.
 */
function percentLines(
  state: GameState,
  city: City,
  quote: CityReading,
  key: CityYieldKey,
): (CityYieldPercent | ProductionModifier)[] {
  const lines: (CityYieldPercent | ProductionModifier)[] = [];
  for (const line of quote.percents) {
    if (line.yield !== key || line.percent === 0) continue;
    lines.push(line);
  }
  if (key === 'production') {
    for (const line of productionModifiers(state, city, city.queue[0])) {
      if (line.percent === 0) continue;
      lines.push(line);
    }
  }
  return lines;
}

/**
 * **The gain, shared by who supplied the percentages** — the ruling of
 * 2026-09-07 (`docs/flags.md`, jj), in one function.
 *
 * `gain` is `banked − Σ flats`: what Entry XVII's two multiplications added to a
 * town's basket, plus the single flooring at the end of them. It is shared over
 * the percentages that were standing on that voice, each weighted by its
 * magnitude, and **same sign only** — a gain among the lines that pushed the
 * town up, a loss among the ones that pushed it down. Nobody is credited with
 * moving a town the way it did not move, and a share can never exceed the gain.
 *
 * A gain with no same-signed weight at all hands the whole figure to `other`:
 * "nobody here earned this" is the true sentence.
 */
export function shareGain(
  gain: number,
  weights: readonly PercentWeight[],
): Record<LedgerClass, number> {
  const shares = {} as Record<LedgerClass, number>;
  for (const cls of LEDGER_CLASSES) shares[cls] = 0;
  if (gain === 0) return shares;
  const counts = (weight: PercentWeight): boolean =>
    gain > 0 ? weight.percent > 0 : weight.percent < 0;
  let sum = 0;
  for (const weight of weights) if (counts(weight)) sum += Math.abs(weight.percent);
  if (sum === 0) {
    shares.other = gain;
    return shares;
  }
  for (const weight of weights) {
    if (!counts(weight)) continue;
    shares[weight.into] += (gain * Math.abs(weight.percent)) / sum;
  }
  return shares;
}

/**
 * A town's banked figure, handed out as the whole numbers a bar can draw.
 *
 * The **parts sum to the total exactly** however the rounding falls:
 * `explainUnitUpkeepRebate`'s running-difference discipline. `weights` is what
 * each class is *owed* — its flats plus its share of the gain — so the division
 * here is a rounding rather than an apportionment, and the last slot carries
 * whatever the rounding left over.
 */
export function shareOut(total: number, weights: readonly number[]): number[] {
  const shares = weights.map(() => 0);
  if (shares.length === 0) return shares;
  let sum = 0;
  for (const weight of weights) sum += weight;
  const last = shares.length - 1;
  if (sum === 0) {
    shares[last] = total;
    return shares;
  }
  let paid = 0;
  for (let at = 0; at < last; at += 1) {
    const share = Math.round((total * weights[at]!) / sum);
    shares[at] = share;
    paid += share;
  }
  shares[last] = total - paid;
  return shares;
}

function add(bag: LedgerBag, into: LedgerClass, line: Partial<CityYields>): void {
  const bucket = bag[into];
  for (const key of VOICES) bucket[key] += line[key] ?? 0;
}

/**
 * **One town's flats, classified** — and no walk at all.
 *
 * `explainCity` returns the labelled list its flats are the fold of
 * (`CityYieldLine`), and every line carries the class its source belongs to,
 * decided in the simulation, once, by the id and never by the label
 * (`classifyCard`, `ledgerClass.ts`).
 */
export function flatsByClass(lines: readonly CityYieldLine[]): LedgerBag {
  const bag = emptyLedgerBag();
  for (const line of lines) add(bag, line.class, line);
  return bag;
}

/** The six voices a bag adds up to. The only sum of one. */
export function foldLedgerBag(bag: LedgerBag): CityYields {
  const total = emptyCityYields();
  for (const cls of LEDGER_CLASSES) {
    for (const key of VOICES) total[key] += bag[cls][key];
  }
  return total;
}

/**
 * **One class of one bag, as a single figure** — the six voices of that class
 * added together.
 *
 * The wager deck's reading of a Ledger class ("everything your caravans pay
 * you"), and a sum of unlike things on purpose: a wager that asked for gold
 * alone would be a card about gold, where the competency check is *how much this
 * part of your realm is worth at all*.
 */
export function foldLedgerClass(bag: LedgerBag, cls: LedgerClass): number {
  const bucket = bag[cls];
  let total = 0;
  for (const key of VOICES) total += bucket[key];
  return total;
}

/**
 * **One town's banked basket, classified** — its flats by who paid them and its
 * multiplied gain by who supplied the percentages, rounded so the eight figures
 * still add to what the town banks.
 *
 * `explainLedger`'s loop body, lifted so the one caller that wants a *town* can
 * have it without a second copy of the two shares.
 */
export function ledgerBagOfCity(state: GameState, city: City): LedgerBag {
  const bag = emptyLedgerBag();
  const town = townOf(state, city);
  if (!town) return bag;
  const flats = flatsByClass(town.reading.lines);
  for (const key of VOICES) {
    const { shares } = shareVoice(state, city, town, flats, key);
    LEDGER_CLASSES.forEach((cls, at) => {
      bag[cls][key] += shares[at]!;
    });
  }
  return bag;
}

/** `readEmpire`'s row for one town, or nothing for a town the seat does not hold. */
function townOf(state: GameState, city: City): TownReading | undefined {
  return readEmpire(state, city.ownerId).towns.find((one) => one.city.id === city.id);
}

/**
 * **One voice of one town, shared out** — the gain by who supplied the
 * percentages, then the whole banked figure rounded over what each class is
 * owed. `ledgerBagOfCity`'s loop body and `deckLinesOfCity`'s starting point,
 * lifted so the class split and the per-card split are one arithmetic and not
 * two that agree today.
 */
function shareVoice(
  state: GameState,
  city: City,
  town: TownReading,
  flats: LedgerBag,
  key: CityYieldKey,
  percents = percentLines(state, city, town.reading, key),
): { gain: Record<LedgerClass, number>; shares: number[] } {
  let paid = 0;
  for (const cls of LEDGER_CLASSES) paid += flats[cls][key];
  const gain = shareGain(town.total[key] - paid, percentWeights(state, city, town.reading, key, percents));
  // `other` last, so that a basket with nothing in it hands its figure to the
  // class that means "nobody here earned this".
  const owed = LEDGER_CLASSES.map((cls) => flats[cls][key] + gain[cls]);
  return { gain, shares: shareOut(town.total[key], owed) };
}

// --- the deck, per card -----------------------------------------------------

/**
 * One card's slice of the statecraft class: what it paid, six voices. The line
 * `explainDeckLedger` returns, and the shape a lifetime row accumulates
 * (`CardYieldTally`, `draft.ts` — the same two fields, so a tally folds through
 * `foldDeckLedger` exactly as a turn's reading does).
 */
interface DeckLedgerLine {
  card: CardId;
  paid: CityYields;
}

/** The row for a card in a list of lines, opened in first-seen order if absent. */
function lineFor<T extends string>(lines: PaidSource<T>[], card: T): PaidSource<T> {
  let held = lines.find((line) => line.card === card);
  if (held === undefined) {
    held = { card, paid: emptyCityYields() };
    lines.push(held);
  }
  return held;
}

/**
 * **One town's deck slice, split by card** — the same two shares
 * `ledgerBagOfCity` takes, taken once more inside the deck's own figure.
 *
 * Per voice: the deck's *rounded* share of the town is the total to split
 * (`shareVoice`'s part for `deck`, so the cards add to the class exactly as the
 * classes add to the town). What each card is owed is its own flats — every
 * deck-classed line carries the card that paid it (`CityYieldLine.card`) — plus
 * its share of the deck's gain, which is the class's gain shared among the
 * deck's own percentages by magnitude and same sign (`shareGain`'s rule, one
 * level down). Then `shareOut` rounds the deck's figure over those, and the
 * last card carries the remainder.
 *
 * The order of the lines is the order the cards were first met — flats first,
 * then percentages — which is the order of the town's own lists and so of the
 * state; nothing here iterates a map.
 */
export function deckLinesOfCity(state: GameState, city: City): DeckLedgerLine[] {
  return classLinesOfCity(state, city, 'deck');
}

/**
 * **One town's slice of one class, split by the card that paid it** —
 * `deckLinesOfCity`'s arithmetic for any class whose lines all carry a card
 * (batch UX8b generalised it, so the Religion class can be split the same way).
 *
 * Per voice: the class's *rounded* share of the town is the total to split
 * (`shareVoice`'s part for `cls`, so the cards add to the class exactly as the
 * classes add to the town). What each card is owed is its own flats plus its
 * share of the class's gain, which is the class's gain shared among the class's
 * own percentages by magnitude and same sign. Then `shareOut` rounds the class's
 * figure over those, and the last card carries the remainder.
 *
 * For `'deck'` this is the very arithmetic the deck ledger and the lifetime
 * tally have always used, in the same order, so those figures do not move.
 */
function classLinesOfCity(state: GameState, city: City, cls: LedgerClass): DeckLedgerLine[] {
  const town = townOf(state, city);
  if (!town) return [];
  return sourceLinesOfTown(state, town, [cls], (line) => line.card);
}

type SourceHandles = { card?: CardId; building?: BuildingId; resource?: ResourceId; meter?: MeterId };
type PaidSource<T extends string> = { card: T; paid: CityYields };

function sourceLinesOfTown<T extends string>(
  state: GameState,
  town: TownReading,
  classes: readonly LedgerClass[],
  sourceOf: (line: SourceHandles) => T | undefined,
  unclaimed?: T,
): PaidSource<T>[] {
  const result: PaidSource<T>[] = [];
  const flats = flatsByClass(town.reading.lines);
  // Resolve each source once for the six voices.
  const groups = classes.map((cls) => {
    const lines = town.reading.lines.filter((line) => line.class === cls)
      .map((line) => ({ source: sourceOf(line), line }));
    return { cls, lines, hasSource: lines.some((row) => row.source !== undefined) };
  });
  for (const key of VOICES) {
    const percents = percentLines(state, town.city, town.reading, key);
    const { gain, shares } = shareVoice(state, town.city, town, flats, key, percents);
    for (const { cls, lines, hasSource } of groups) {
      if (!hasSource && gain[cls] === 0 && unclaimed === undefined) continue;
      const sources: (T | undefined)[] = [];
      const owed: number[] = [];
      const owe = (source: T | undefined, amount: number): void => {
        const at = sources.indexOf(source);
        if (at >= 0) owed[at]! += amount;
        else {
          sources.push(source);
          owed.push(amount);
        }
      };
      for (const { source, line } of lines) {
        if (line[key] !== 0) owe(source, line[key]);
      }
      const change = gain[cls];
      if (change !== 0) {
        const weights = percents.filter((line) =>
          classifyPercent(line) === cls && Math.sign(line.percent) === Math.sign(change));
        const sum = weights.reduce((total, line) => total + Math.abs(line.percent), 0);
        for (const line of weights) owe(sourceOf(line), change * Math.abs(line.percent) / sum);
        // A gain no percentage of the class supplied (`shareGain`'s fallback to
        // `other`) goes to `unclaimed` when the caller names one.
        if (sum === 0) owe(unclaimed, change);
      }
      // The final class carries the rounding remainder, even for a yield
      // with no contributing flat or percentage in that class.
      const share = shares[LEDGER_CLASSES.indexOf(cls)]!;
      if (sources.length === 0 && unclaimed !== undefined && share !== 0) owe(unclaimed, share);
      if (!sources.some((source) => source !== undefined)) continue;
      // Include ordinary income in the split so a source shares its class with
      // all other contributors, including the ground and the town's buildings.
      const parts = shareOut(share, owed);
      sources.forEach((source, at) => {
        if (source !== undefined) lineFor(result, source).paid[key] += parts[at]!;
      });
    }
  }
  return result;
}

/**
 * **What the deck pays this empire this turn, card by card** — the statecraft
 * class of `explainLedger`, split by who paid it: every town's `deckLinesOfCity`
 * and then the empire's own deck-classed lines (a card's empire-scale payout,
 * which carries its card and needs no split), merged per card in first-met
 * order. The six voices summed over these lines are `explainLedger`'s deck
 * figures, and the test pins it.
 */
export function explainDeckLedger(state: GameState, playerId: number): DeckLedgerLine[] {
  const lines: DeckLedgerLine[] = [];
  const reading = readEmpire(state, playerId);
  for (const { city } of reading.towns) {
    for (const line of deckLinesOfCity(state, city)) {
      const held = lineFor(lines, line.card);
      for (const key of VOICES) held.paid[key] += line.paid[key];
    }
  }
  for (const line of reading.lines) {
    if (line.card === undefined || classifyEmpireLine(line) !== 'deck') continue;
    const held = lineFor(lines, line.card);
    for (const key of VOICES) held.paid[key] += line[key];
  }
  return lines;
}

/** Use the same building rules as the In play screen. Resource signatures and
 * technology effects also count toward the score. A prefix keeps resource ids
 * and holy sites separate from card ids. */
function inPlaySource(line: SourceHandles): string | undefined {
  if (line.card !== undefined) {
    if (!isBuildingId(line.card) || classifyCard(line.card) !== 'buildings') return line.card;
    return oneOfAKind(line.card) || buildingOpensChairs(line.card) ? line.card : undefined;
  }
  if (line.building !== undefined && (oneOfAKind(line.building) || buildingOpensChairs(line.building))) {
    return line.building;
  }
  if (line.resource !== undefined && resourceDef(line.resource).kind === 'luxury') return `resource:${line.resource}`;
  return undefined;
}

const OUTSIDE_DECK = LEDGER_CLASSES.filter((cls) => cls !== 'deck');

/** Direct payments from In play sources in the town's other Ledger classes. */
export function additionalInPlayLinesOfTown(state: GameState, town: TownReading): PaidSource<string>[] {
  return sourceLinesOfTown(state, town, OUTSIDE_DECK, inPlaySource);
}

function nonDeckSources(state: GameState, playerId: number): PaidSource<string>[] {
  const rows: PaidSource<string>[] = [];
  const reading = readEmpire(state, playerId);
  for (const town of reading.towns) {
    for (const entry of additionalInPlayLinesOfTown(state, town)) {
      const row = lineFor(rows, entry.card);
      for (const key of VOICES) row.paid[key] += entry.paid[key];
    }
  }
  for (const line of reading.lines) {
    if (classifyEmpireLine(line) === 'deck') continue;
    if (line.cardPayments) {
      for (const payment of line.cardPayments) lineFor(rows, payment.card).paid.gold += payment.gold;
      continue;
    }
    const source = line.founderShare === undefined ? inPlaySource(line) : `holyCity:${line.founderShare}`;
    if (source === undefined) continue;
    const row = lineFor(rows, source);
    for (const key of VOICES) row.paid[key] += line[key];
  }
  return rows;
}

/** The six voices a list of deck lines adds up to — a turn's, or a lifetime's. */
export function foldDeckLedger(lines: readonly { paid: CityYields }[]): CityYields {
  const total = emptyCityYields();
  for (const line of lines) {
    for (const key of VOICES) total[key] += line.paid[key];
  }
  return total;
}

/**
 * **The lifetime tally's one writer** — `PlayerStatecraft.yieldTallies`, added
 * to once a turn from `explainDeckLedger` (`docs/flags.md` (bbbbbb)).
 *
 * Called from exactly one place: the head of the `collectYields` phase in
 * `turn.ts`, before the banks, so the reading is the one the Ledger printed for
 * this turn (the module docblock says why the head and not the middle). Every
 * real seat, in seat order; the wild holds no cards and is out of it by the
 * clause that keeps it out of every meter.
 *
 * A card that paid nothing this turn writes no row and moves none — so a seat
 * whose deck has never paid serialises exactly as it did before this field
 * existed, and a card's row opens on the turn it first pays. Nothing is ever
 * removed or zeroed here or anywhere.
 *
 * Announces nothing, deliberately: no slate tenant folds a yield from this
 * field — the score reads it and the score is not a memo.
 *
 * It also writes `PlayerStatecraft.inPlayMeterTallies` (schema 270): the
 * renown, happiness and authority the sources in play gave this turn
 * (`explainInPlayMeters`), added to each source's lifetime row.
 */
export function recordDeckTally(state: GameState): void {
  for (const player of realPlayers(state)) {
    const sc = player.statecraft;
    // A state restored from a print older than schema 117 has no rows at all.
    if (sc.yieldTallies === undefined) sc.yieldTallies = [];
    accumulatePaid(sc.yieldTallies, explainDeckLedger(state, player.id));
    const other = nonDeckSources(state, player.id);
    if (other.length > 0) accumulatePaid(sc.inPlayYieldTallies ??= [], other);
    // The renown, happiness and authority the same sources gave this turn
    // (schema 270). Read at the same moment, so the nine score lines count the
    // same turns.
    const meters = explainInPlayMeters(state, player.id);
    if (meters.length > 0) accumulateMeters(sc.inPlayMeterTallies ??= [], meters);
  }
}

function accumulatePaid<T extends string>(rows: PaidSource<T>[], turn: PaidSource<T>[]): void {
  for (const line of turn) {
    if (!VOICES.some((key) => line.paid[key] !== 0)) continue;
    const row = lineFor(rows, line.card);
    for (const key of VOICES) row.paid[key] += line.paid[key];
  }
}

// --- renown, happiness and authority from sources in play (schema 270) -----

/**
 * The three figures beside the six yields that a source in play can give: the
 * ruling of 2026-11-26 (`docs/flags.md`, "The score"), "add renown, happiness,
 * and authority to this score, basically all yields that appear in the 'in-play'
 * screen".
 */
export const IN_PLAY_METERS = ['renown', 'happiness', 'authority'] as const;
export type InPlayMeter = (typeof IN_PLAY_METERS)[number];
export type InPlayMeters = Record<InPlayMeter, number>;

/** One source's part of the three this turn, keyed as `inPlayYieldTallies` keys a row. */
interface InPlayMeterLine {
  card: string;
  paid: InPlayMeters;
}

function emptyInPlayMeters(): InPlayMeters {
  return { renown: 0, happiness: 0, authority: 0 };
}

/** The row for a source in a list of meter lines, opened in first-met order if absent. */
function meterLineFor(lines: InPlayMeterLine[], card: string): InPlayMeterLine {
  let held = lines.find((line) => line.card === card);
  if (held === undefined) {
    held = { card, paid: emptyInPlayMeters() };
    lines.push(held);
  }
  return held;
}

/**
 * One meter line, shared out to the sources in play that paid it: each card's
 * part (`meterCardShares`) whose card passes `inPlaySource`, and the building's
 * own part (the line less its cards) when the building does. So a wonder's or
 * a card's contentment counts, and a temple's own does not, by the rule the six
 * yield tallies use.
 */
function addMeterLine(lines: InPlayMeterLine[], meter: InPlayMeter, entry: MeterContribution): void {
  let own = entry.value;
  for (const share of meterCardShares(entry)) {
    own -= share.value;
    const source = inPlaySource({ card: share.card });
    if (source !== undefined && share.value !== 0) credit(lines, source, meter, share.value);
  }
  if (entry.building === undefined || own === 0) return;
  const source = inPlaySource({ building: entry.building });
  if (source !== undefined) credit(lines, source, meter, own);
}

/** Adds an amount to one source's figure for one of the three. */
function credit(lines: InPlayMeterLine[], card: string, meter: InPlayMeter, amount: number): void {
  meterLineFor(lines, card).paid[meter] += amount;
}

/**
 * **What the sources in play gave this empire this turn**, in renown, happiness
 * and authority, source by source.
 *
 * "Sources in play" is the six yield tallies' reading (`inPlaySource`): every
 * card (the council, beliefs, rites, legacies, technologies, timed effects,
 * the leader's lines), and the buildings the In play screen shows (wonders,
 * empire buildings, buildings that open a council chair). An ordinary building,
 * a luxury, a town's citizens and the palace are not sources in play here.
 *
 *   · **happiness** and **authority**: the lines of each meter (`readMeter`)
 *     that a card or such a building paid, signed, so a malice's cost counts
 *     against it;
 *   · **renown**: the recurring lines of `explainRenownByTown` that a card or
 *     such a building paid. A lump (a wonder's completion, a Triumph) is not a
 *     trickle and is not counted.
 *
 * The order is the order each source is first met: happiness, then authority,
 * then renown, each in its own list's order, which is the state's.
 */
export function explainInPlayMeters(state: GameState, playerId: number): InPlayMeterLine[] {
  const lines: InPlayMeterLine[] = [];
  for (const entry of readMeter(state, playerId, 'happiness').entries) addMeterLine(lines, 'happiness', entry);
  for (const entry of readMeter(state, playerId, 'authority').entries) addMeterLine(lines, 'authority', entry);
  for (const { line, card } of explainRenownByTown(state, playerId)) {
    if (!line.perTurn || card === undefined || line.amount === 0) continue;
    const source = inPlaySource({ card });
    if (source !== undefined) credit(lines, source, 'renown', line.amount);
  }
  return lines;
}

/** The three figures a list of meter lines adds up to: a turn's, or a lifetime's. */
export function foldInPlayMeters(lines: readonly { paid: InPlayMeters }[]): InPlayMeters {
  const total = emptyInPlayMeters();
  for (const line of lines) {
    for (const key of IN_PLAY_METERS) total[key] += line.paid[key];
  }
  return total;
}

function accumulateMeters(rows: InPlayMeterLine[], turn: readonly InPlayMeterLine[]): void {
  for (const line of turn) {
    if (!IN_PLAY_METERS.some((key) => line.paid[key] !== 0)) continue;
    const row = meterLineFor(rows, line.card);
    for (const key of IN_PLAY_METERS) row.paid[key] += line.paid[key];
  }
}

/** One voice's row on band 1: what it made, and who made it. */
export interface LedgerVoice {
  key: CityYieldKey;
  /** `readEmpire`'s own figure for this voice — the number on the chip. */
  total: number;
  byClass: Record<LedgerClass, number>;
}

/**
 * The whole of band 1: the six voices, each split eight ways.
 *
 * Assembled in `readEmpire`'s order and out of `readEmpire`'s own summands —
 * every town's `foldCity`, then the empire's own list (`explainEmpireLines`: the
 * luxury signatures, the outbound foreign routes, the treasury's ledger, the
 * empire-scale card lines, and the empire stage over the fold of them) — so the
 * six totals here are that function's six totals, and the test pins it.
 *
 * The empire lines are banked after every city has collected and take the empire
 * stage themselves; the stage arrives as its own line and lands in **other**.
 */
export function explainLedger(state: GameState, playerId: number): LedgerVoice[] {
  const bag = emptyLedgerBag();
  const reading = readEmpire(state, playerId);

  for (const { city } of reading.towns) {
    const town = ledgerBagOfCity(state, city);
    for (const cls of LEDGER_CLASSES) add(bag, cls, town[cls]);
  }

  for (const line of reading.lines) {
    add(bag, classifyEmpireLine(line), line);
  }

  return VOICES.map((key) => {
    const byClass = {} as Record<LedgerClass, number>;
    let total = 0;
    for (const cls of LEDGER_CLASSES) {
      byClass[cls] = bag[cls][key];
      total += bag[cls][key];
    }
    return { key, total, byClass };
  });
}

/** The whole empire's basket, classified — `explainLedger` as a bag. */
export function ledgerBagOfEmpire(state: GameState, playerId: number): LedgerBag {
  const bag = emptyLedgerBag();
  for (const voice of explainLedger(state, playerId)) {
    for (const cls of LEDGER_CLASSES) bag[cls][voice.key] += voice.byClass[cls];
  }
  return bag;
}

// --- the Ledger's ten headings and three costs (2026-11-27) -----------------

/**
 * The twelve headings the Ledger screen prints, in the order it prints them.
 *
 * The user's ruling of 2026-11-27 (`docs/flags.md`, "Ledger and Census, final
 * design"): use the old Ledger's source headings, with "headings for
 * government, wonders, resources". The eight classes (`LedgerClass`) have no
 * heading for government or for resources, so classes are split here:
 *
 *   · `tiles` becomes **land** and **resources**. A line that names a resource
 *     (`CityYieldLine.resource`, `EmpireYieldLine.resource`) is the resource's;
 *     every other line of the class is the land's. A resource's own yield on a
 *     worked hex is part of the hex's fold and stays with the land, because
 *     `foldTile` cannot give it back as a line of its own (the docblock on
 *     `classifyImprovement` says why).
 *   · `deck` becomes **government** and **orders**. A government card and a
 *     Doctrine are the government's; every other card of the class (an Order,
 *     a malice) is the Orders'.
 *
 * `other` is split too, on the user's rulings of 2026-11-27 ("happiness yes";
 * the built Ledger's "Technologies" held the leftovers and read −31 gold; then
 * "the ledger: two rows"):
 *
 *   · **happiness** and **authority**: what each meter's tiers, deficit and
 *     bonuses add to or take from a yield. In a town, the share of the gain
 *     that a percentage carrying that `meter` supplied; in the empire's own
 *     lines, the same share of the empire stage line (`splitStageLine`).
 *   · **other**: everything else in the class. What a town makes by being a
 *     town (a citizen's science, a town's base culture), a technology's card
 *     effects, a bead's cap, the difficulty and arrears percentages, a gain no
 *     percentage supplied, and the rounding of a town's shares.
 *
 * The eight classes stay as they are. Wagers and the score read them, so the
 * split is a second reading over the same lines and never a new class.
 */
export const LEDGER_HEADINGS = [
  'land',
  'resources',
  'buildings',
  'wonders',
  'government',
  'orders',
  'religion',
  'people',
  'trade',
  'happiness',
  'authority',
  'other',
] as const;
export type LedgerHeading = (typeof LEDGER_HEADINGS)[number];

/**
 * The three costs the Ledger prints under the headings: the three bills of
 * `explainEmpireGold` that the old Ledger summed into one "out again" row. Each
 * is taken out of the class its line is filed under (`EMPIRE_GOLD_CLASS`), so
 * a heading prints what came in and the cost prints what went out again.
 */
export const LEDGER_COSTS = ['buildingUpkeep', 'unitUpkeep', 'roadUpkeep'] as const;
export type LedgerCost = (typeof LEDGER_COSTS)[number];

/** A line of the Ledger screen: a heading or a cost. */
export type LedgerSheetKey = LedgerHeading | LedgerCost;

/**
 * Which empire-gold line is which cost, by the head of its label. The same
 * handle `EMPIRE_GOLD_CLASS` keys on, for the same reason: `TradeGoldLine`
 * offers no other. A line whose head is not here stays under its heading.
 */
export const EMPIRE_GOLD_COST: Record<string, LedgerCost> = {
  'Building maintenance': 'buildingUpkeep',
  'Unit maintenance': 'unitUpkeep',
  'Road maintenance': 'roadUpkeep',
};

/** The heading each class prints under when nothing splits it. */
const CLASS_HEADING: Record<LedgerClass, LedgerHeading> = {
  tiles: 'land',
  buildings: 'buildings',
  deck: 'orders',
  religion: 'religion',
  people: 'people',
  trade: 'trade',
  wonders: 'wonders',
  other: 'other',
};

/** One line of the Ledger screen: what one heading or one cost paid this turn, six voices. */
export interface LedgerSheetLine {
  line: LedgerSheetKey;
  /** True for the three costs. */
  cost: boolean;
  paid: CityYields;
}

/** A land line names a resource; every other line of the class is the land's. */
function landOrResource(line: SourceHandles): LedgerHeading {
  return line.resource === undefined ? 'land' : 'resources';
}

/** A government card or a Doctrine is the government's; every other card of the deck is the Orders'. */
function governmentOrOrders(line: SourceHandles): LedgerHeading {
  const card = line.card;
  return card !== undefined && (isGovernmentId(card) || isDoctrineId(card)) ? 'government' : 'orders';
}

/** The `other` class's three headings: a meter's two, and the rest. */
type OtherHeading = MeterId | 'other';

/** A percentage a meter supplied is that meter's; every other line of the class is other. */
function meterOrOther(line: SourceHandles): OtherHeading {
  return line.meter ?? 'other';
}

/**
 * **The empire stage line, shared between the two meters and the rest** — the
 * empire's own half of the `other` split. The line is what the empire stage's
 * percentages added over the empire's additive lines (`explainEmpireLines`):
 * the meter tiers, the difficulty and the arrears together. The stage has one
 * multiplication and no city stage, so what each percentage added is in
 * proportion to it, and the line is shared by `shareGain`'s rule: same sign
 * only, by magnitude, and a gain with no same-signed percentage is other's.
 */
function splitStageLine(line: EmpireYieldLine, state: GameState, playerId: number): Record<OtherHeading, CityYields> {
  const parts = { happiness: emptyCityYields(), authority: emptyCityYields(), other: emptyCityYields() };
  const empire = readEmpirePercents(state, playerId);
  const percents = [...empire.meters, ...empire.arrears];
  for (const key of VOICES) {
    const gain = line[key];
    if (gain === 0) continue;
    const weights = percents.filter((one) => one.yield === key && Math.sign(one.percent) === Math.sign(gain));
    let sum = 0;
    for (const one of weights) sum += Math.abs(one.percent);
    if (sum === 0) {
      parts.other[key] += gain;
      continue;
    }
    for (const one of weights) parts[meterOrOther(one)][key] += (gain * Math.abs(one.percent)) / sum;
  }
  return parts;
}

/** Where one empire-scale line prints: a cost, a split heading, or its class's heading. */
function sheetKeyOfEmpireLine(line: EmpireYieldLine): LedgerSheetKey {
  if (line.origin === 'gold' && line.card === undefined) {
    const cost = EMPIRE_GOLD_COST[line.source.split(' · ')[0] ?? ''];
    if (cost !== undefined) return cost;
  }
  const cls = classifyEmpireLine(line);
  if (cls === 'tiles') return landOrResource(line);
  if (cls === 'deck') return governmentOrOrders(line);
  return CLASS_HEADING[cls];
}

/**
 * **The Ledger screen's reading**: the twelve headings and the three costs,
 * each with what it paid this turn, in the order the screen prints them.
 * Fifteen lines always, so a heading keeps its place when it pays nothing.
 *
 * It is `explainLedger` read one level finer, from the same lines:
 *
 *   · in each town, five classes are taken whole from `ledgerBagOfCity`; the
 *     land, the deck and `other` are split by `sourceLinesOfTown`, the
 *     arithmetic the deck ledger uses, which shares the class's own rounded
 *     figure, so the parts add up to the class exactly;
 *   · each empire line is filed whole under one heading or one cost
 *     (`sheetKeyOfEmpireLine`), except the empire stage line, which is shared
 *     between happiness, authority and other (`splitStageLine`).
 *
 * So the fifteen lines add up, voice by voice, to `explainLedger`'s totals,
 * which are `readEmpire`'s (the top bar's figures). `foldLedgerSheet` is that
 * sum, and the test pins it. A reading only.
 */
export function explainLedgerSheet(state: GameState, playerId: number): LedgerSheetLine[] {
  const lines: LedgerSheetLine[] = [
    ...LEDGER_HEADINGS.map((line) => ({ line, cost: false, paid: emptyCityYields() })),
    ...LEDGER_COSTS.map((line) => ({ line, cost: true, paid: emptyCityYields() })),
  ];
  const at = (key: LedgerSheetKey): CityYields => lines.find((entry) => entry.line === key)!.paid;
  const reading = readEmpire(state, playerId);
  for (const town of reading.towns) {
    const bag = ledgerBagOfCity(state, town.city);
    for (const cls of LEDGER_CLASSES) {
      if (cls === 'tiles' || cls === 'deck' || cls === 'other') continue;
      addVoices(at(CLASS_HEADING[cls]), bag[cls]);
    }
    for (const part of sourceLinesOfTown(state, town, ['tiles'], landOrResource)) addVoices(at(part.card), part.paid);
    for (const part of sourceLinesOfTown(state, town, ['deck'], governmentOrOrders)) addVoices(at(part.card), part.paid);
    for (const part of sourceLinesOfTown(state, town, ['other'], meterOrOther, 'other')) addVoices(at(part.card), part.paid);
  }
  for (const line of reading.lines) {
    if (line.origin === 'stage') {
      const parts = splitStageLine(line, state, playerId);
      for (const key of ['happiness', 'authority', 'other'] as const) addVoices(at(key), parts[key]);
    } else addVoices(at(sheetKeyOfEmpireLine(line)), line);
  }
  return lines;
}

/** Adds six voices into a bag. */
function addVoices(into: CityYields, from: Partial<CityYields>): void {
  for (const key of VOICES) into[key] += from[key] ?? 0;
}

/** What every line of the Ledger screen adds up to: what the empire banks each turn. The only sum of one. */
export function foldLedgerSheet(lines: readonly LedgerSheetLine[]): CityYields {
  const total = emptyCityYields();
  for (const line of lines) addVoices(total, line.paid);
  return total;
}

/** What the ten headings add up to, before the costs: what comes in. */
export function foldLedgerIncome(lines: readonly LedgerSheetLine[]): CityYields {
  return foldLedgerSheet(lines.filter((line) => !line.cost));
}

// --- the religion, per source (batch UX8b) ----------------------------------

/**
 * Where one slice of the Religion class came from.
 *
 *   · `card` — a card of the faith: a god, a follower or enhancer belief, a rite
 *     a town is keeping, or a cathedral's consecration (`classifyCard` files all
 *     of these under religion, and `beliefPoolOf` / `isRiteId` /
 *     `isConsecrationId` say which);
 *   · `founderShare` — what a religion pays whoever holds its holy city
 *     (`RELIGION.founderTrickle`). It is no card's clause, so it is named by the
 *     religion it belongs to.
 */
export type ReligionLedgerSource =
  | { kind: 'card'; card: CardId }
  | { kind: 'founderShare'; religion: ReligionId };

/** One source's slice of the Religion class: what it paid this turn, six voices. */
interface ReligionLedgerLine {
  source: ReligionLedgerSource;
  paid: CityYields;
}

function sameReligionSource(a: ReligionLedgerSource, b: ReligionLedgerSource): boolean {
  if (a.kind === 'card') return b.kind === 'card' && b.card === a.card;
  return b.kind === 'founderShare' && b.religion === a.religion;
}

/** The row for a source in a list of lines, opened in first-met order if absent. */
function religionLineFor(lines: ReligionLedgerLine[], source: ReligionLedgerSource): ReligionLedgerLine {
  let held = lines.find((line) => sameReligionSource(line.source, source));
  if (held === undefined) {
    held = { source, paid: emptyCityYields() };
    lines.push(held);
  }
  return held;
}

/**
 * **What the religion pays this empire this turn, source by source** — the
 * Religion class of `explainLedger` split by who paid it, for the faith screen's
 * Bonuses tab (`docs/plans/faith-screen-f1.md`).
 *
 * The towns first, each split by `classLinesOfCity` (the deck ledger's
 * arithmetic for the religion class), then the empire's own religion lines: a
 * card's empire-scale payout under its card, and a founder's share under its
 * religion. Merged per source in first-met order, which is the order of the
 * towns' own lists and so of the state.
 *
 * The six voices summed over these lines are `explainLedger`'s religion figures
 * (rule 5: the list is what the slice is the fold of), and the test pins it
 * voice by voice.
 */
export function explainReligionLedger(state: GameState, playerId: number): ReligionLedgerLine[] {
  const lines: ReligionLedgerLine[] = [];
  const reading = readEmpire(state, playerId);
  for (const { city } of reading.towns) {
    for (const line of classLinesOfCity(state, city, 'religion')) {
      const held = religionLineFor(lines, { kind: 'card', card: line.card });
      for (const key of VOICES) held.paid[key] += line.paid[key];
    }
  }
  for (const line of reading.lines) {
    if (classifyEmpireLine(line) !== 'religion') continue;
    // `classifyEmpireLine` files a line here only by its founder's share or by
    // its card, so one of the two is always set.
    const source: ReligionLedgerSource =
      line.founderShare !== undefined
        ? { kind: 'founderShare', religion: line.founderShare }
        : { kind: 'card', card: line.card! };
    const held = religionLineFor(lines, source);
    for (const key of VOICES) held.paid[key] += line[key];
  }
  return lines;
}

/**
 * **One town's Religion class, split by the card that paid it**: the deck
 * ledger's arithmetic (`classLinesOfCity`) for the religion class. Whole
 * numbers that add up to the town's Religion slice.
 *
 * The faith screen reads it in two places that must agree: the Rites tab prints
 * what a kept rite pays in its town, and the Bonuses tab's cards list each
 * source's figure town by town. A reading only; nothing writes from it.
 */
export function religionLinesOfCity(state: GameState, city: City): DeckLedgerLine[] {
  return classLinesOfCity(state, city, 'religion');
}

/** Where one source's slice was paid: a town, or (`cityId` null) the empire's own lines. */
interface ReligionLedgerPart {
  cityId: number | null;
  paid: CityYields;
}

/** One source's slice of the Religion class, with where it was paid. */
export interface ReligionLedgerPlaces extends ReligionLedgerLine {
  /** In the towns' order (`state.cities`), then the empire's own lines. */
  parts: ReligionLedgerPart[];
}

/**
 * **`explainReligionLedger`, with each source's figure split by where it was
 * paid**: one part a town (`religionLinesOfCity`), and one for the empire's own
 * religion lines (a card's empire-scale payout, a founder's share).
 *
 * The walk is `explainReligionLedger`'s, in the same order, so each source's
 * `paid` is that function's figure exactly (the test pins it) and the parts of
 * a source add up to its `paid`. The Bonuses tab's hover cards print the parts
 * town by town. A reading only.
 */
export function explainReligionLedgerByPlace(
  state: GameState,
  playerId: number,
): ReligionLedgerPlaces[] {
  const lines: ReligionLedgerPlaces[] = [];
  const entryFor = (source: ReligionLedgerSource): ReligionLedgerPlaces => {
    let held = lines.find((line) => sameReligionSource(line.source, source));
    if (held === undefined) {
      held = { source, paid: emptyCityYields(), parts: [] };
      lines.push(held);
    }
    return held;
  };
  const partFor = (entry: ReligionLedgerPlaces, cityId: number | null): ReligionLedgerPart => {
    let part = entry.parts.find((one) => one.cityId === cityId);
    if (part === undefined) {
      part = { cityId, paid: emptyCityYields() };
      entry.parts.push(part);
    }
    return part;
  };
  const reading = readEmpire(state, playerId);
  for (const { city } of reading.towns) {
    for (const line of classLinesOfCity(state, city, 'religion')) {
      const entry = entryFor({ kind: 'card', card: line.card });
      const part = partFor(entry, city.id);
      for (const key of VOICES) {
        entry.paid[key] += line.paid[key];
        part.paid[key] += line.paid[key];
      }
    }
  }
  for (const line of reading.lines) {
    if (classifyEmpireLine(line) !== 'religion') continue;
    const source: ReligionLedgerSource =
      line.founderShare !== undefined
        ? { kind: 'founderShare', religion: line.founderShare }
        : { kind: 'card', card: line.card! };
    const entry = entryFor(source);
    const part = partFor(entry, null);
    for (const key of VOICES) {
      entry.paid[key] += line[key];
      part.paid[key] += line[key];
    }
  }
  return lines;
}

/** The six voices a list of religion lines adds up to. The only sum of one. */
export function foldReligionLedger(lines: readonly ReligionLedgerLine[]): CityYields {
  const total = emptyCityYields();
  for (const line of lines) {
    for (const key of VOICES) total[key] += line.paid[key];
  }
  return total;
}

/**
 * One slice of the empire's faith a turn, for the Bonuses tab's headline: either
 * one of the religion's own sources, or one of the Ledger's other classes taken
 * whole.
 *
 * The user's ruling of 2026-10-15 (`docs/flags.md` (ssssss) 4.3) keeps Order
 * cards off the faith screen, so the deck is one `class` slice (`'deck'`, which
 * the screen names as Statecraft), never a slice per card.
 */
type FaithLedgerLine =
  | { kind: 'religion'; source: ReligionLedgerSource; faith: number }
  | { kind: 'class'; class: LedgerClass; faith: number };

/**
 * **The empire's faith a turn, as the slices the faith screen's headline bar
 * draws**: the Ledger's faith row in its own class order, with the Religion
 * class opened up into its sources (`explainReligionLedger`) and every other
 * class (worked land, buildings, the deck, wonders, and so on) kept whole as
 * the Ledger groups it. Slices paying no faith are left out.
 *
 * Its fold is the Ledger's faith total, which is the top bar's faith figure
 * (`readEmpire`), so the headline cannot disagree with the bar.
 */
export function explainFaithLedger(state: GameState, playerId: number): FaithLedgerLine[] {
  const faith = explainLedger(state, playerId).find((voice) => voice.key === 'faith');
  if (faith === undefined) return [];
  const lines: FaithLedgerLine[] = [];
  for (const cls of LEDGER_CLASSES) {
    if (cls !== 'religion') {
      const amount = faith.byClass[cls];
      if (amount !== 0) lines.push({ kind: 'class', class: cls, faith: amount });
      continue;
    }
    for (const line of explainReligionLedger(state, playerId)) {
      if (line.paid.faith !== 0) {
        lines.push({ kind: 'religion', source: line.source, faith: line.paid.faith });
      }
    }
  }
  return lines;
}

/** The faith a list of faith slices adds up to. The only sum of one. */
export function foldFaithLedger(lines: readonly FaithLedgerLine[]): number {
  let total = 0;
  for (const line of lines) total += line.faith;
  return total;
}

// --- what a charter's own thing pays (the ruling of 2026-11-25) ----------------

/**
 * One place a charter's thing paid this turn, and what it paid there: the six
 * yields, and happiness, authority and renown each turn.
 */
export interface CharterPaysLine {
  /** A town's name, `CHARTER_REALM` for the empire's own lines, or a meter line's own label. */
  source: string;
  paid: CityYields & InPlayMeters;
}

/** The source of the empire's own lines (a card's empire-scale payout). */
export const CHARTER_REALM = 'Across the realm';

/**
 * The handles a charter's thing pays under: the building a building charter
 * opens, or the technology a technology charter opens with the buildings only
 * that technology opens (`unlocks.buildings`). A charter that opens an
 * improvement, a unit or a rite has none, because no line of the books carries
 * an improvement, a unit or a rite as its handle.
 */
function charterHandles(charter: OrderId): ReadonlySet<string> {
  const unlocks = orderDef(charter).charter?.unlocks;
  if (unlocks === undefined) return new Set();
  if (unlocks.building !== undefined) return new Set([unlocks.building]);
  if (unlocks.tech !== undefined) return new Set([unlocks.tech, ...(techDef(unlocks.tech).unlocks.buildings ?? [])]);
  return new Set();
}

/**
 * **What a charter's own thing pays this empire now** (the user, 2026-11-25:
 * "charters should just show the bonus that their technology or buildings
 * produce"). A reading only: nothing is written, so a replay cannot change.
 *
 * It counts every line of the books whose handle names the charter's thing
 * (`charterHandles`):
 *
 *   · in each town of the seat, the town's own lines (`explainCity`, through
 *     `readEmpire`) whose `building` or `card` is the thing, with the share of
 *     the town's two stages the Ledger gives those lines (`sourceLinesOfTown`,
 *     the split `explainLedger` and the score's sources in play already use).
 *     So a building's own row, a card effect a building carries, and a
 *     technology's card effects are each counted once, as the town banks them;
 *   · the empire's own lines (`explainEmpireLines`) whose `card` is the thing;
 *   · each happiness and authority line the thing paid: a card's share of the
 *     line, and a building's own part of its line (`meterCardShares`, as
 *     `addMeterLine` reads it);
 *   · the renown each turn of each line whose card is the thing.
 *
 * It does not count a technology that opens nothing but a rule, an improvement
 * a technology lets a worker build, or what the charter's thing makes possible
 * later (a unit, a rite). The figure is in no sum on the In play screen: these
 * lines are already counted where the Ledger files them.
 */
export function explainCharterPays(state: GameState, playerId: number, charter: OrderId): CharterPaysLine[] {
  const handles = charterHandles(charter);
  if (handles.size === 0) return [];
  const lines: CharterPaysLine[] = [];
  const lineAt = (source: string): CharterPaysLine => {
    let held = lines.find((line) => line.source === source);
    if (held === undefined) {
      held = { source, paid: { ...emptyCityYields(), ...emptyInPlayMeters() } };
      lines.push(held);
    }
    return held;
  };
  const named = (handle: string | undefined): boolean => handle !== undefined && handles.has(handle);
  const reading = readEmpire(state, playerId);
  for (const town of reading.towns) {
    const paid = sourceLinesOfTown(state, town, LEDGER_CLASSES, (line) =>
      named(line.building) || named(line.card) ? 'charter' : undefined,
    );
    for (const row of paid) {
      if (!VOICES.some((key) => row.paid[key] !== 0)) continue;
      const line = lineAt(town.city.name);
      for (const key of VOICES) line.paid[key] += row.paid[key];
    }
  }
  for (const empire of reading.lines) {
    if (!named(empire.card) || empire.founderShare !== undefined) continue;
    if (!VOICES.some((key) => empire[key] !== 0)) continue;
    const line = lineAt(CHARTER_REALM);
    for (const key of VOICES) line.paid[key] += empire[key];
  }
  for (const meter of ['happiness', 'authority'] as const) {
    for (const entry of readMeter(state, playerId, meter).entries) {
      let own = entry.value;
      let paid = 0;
      for (const share of meterCardShares(entry)) {
        own -= share.value;
        if (named(share.card)) paid += share.value;
      }
      if (named(entry.building)) paid += own;
      if (paid !== 0) lineAt(entry.source).paid[meter] += paid;
    }
  }
  for (const { cityId, line, card } of explainRenownByTown(state, playerId)) {
    if (!line.perTurn || !named(card) || line.amount === 0) continue;
    const town = cityId === null ? undefined : state.cities.find((city) => city.id === cityId);
    lineAt(town?.name ?? CHARTER_REALM).paid.renown += line.amount;
  }
  return lines;
}

/** What a charter's lines add up to: the nine figures. The only sum of one. */
export function foldCharterPays(lines: readonly CharterPaysLine[]): CityYields & InPlayMeters {
  const total = { ...emptyCityYields(), ...emptyInPlayMeters() };
  for (const line of lines) {
    for (const key of VOICES) total[key] += line.paid[key];
    for (const key of IN_PLAY_METERS) total[key] += line.paid[key];
  }
  return total;
}

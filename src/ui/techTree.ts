/**
 * The star chart: the technology tree as the magister's sky.
 *
 * A full-screen overlay opened from the research section of the HUD's empire
 * drawer (or `T`), and the one deliberately dark surface in a light interface —
 * ink ground, gilt stars, hairline sight-lines between a node and the nodes it
 * depends on (see the flourish set in Entry VII of `docs/design-notes.md`).
 * Everything else on the screen is parchment on a table; this is the table at
 * night.
 *
 * **Not on `modalShell.ts`.** With the Abacus, this is one of the two
 * full-screen overlays batch H5 left off the parchment sheets' shared frame, and
 * for reasons written into `setOpen` below: the chart is laid out from the height
 * of the element it is going into, so the opening is a sequence with a measure in
 * the middle of it; it puts the keyboard back where it found it rather than on a
 * bar control; and its Escape is claimed on the overlay rather than the window so
 * that the same handler can swallow `T` before `controls.ts` reopens what it just
 * shut. It keeps a second, non-capturing window listener for the presses that
 * start outside the overlay — see `onWindowKeyDown`.
 *
 * It also fills the research section of the empire drawer (`renderStatus`, at
 * the foot of this file): what the empire is learning, and the way into this
 * screen. It was the HUD's research card until batch UX3 moved it into the
 * drawer and kept its ids. It is written here rather than in a module of its
 * own so that one file reads `researching`, and the section and the lit node in
 * the chart cannot come to two different conclusions about it. The empire
 * panel's research bar reads the same figures through `researchProgress`, at
 * the same rate.
 *
 * It reads the simulation and sends exactly one command
 * -----------------------------------------------------
 * Every state a node can be in — researched, being researched, available,
 * locked — is derived from `src/sim/tech.ts`, and whether a node can be clicked
 * is `researchError(...) === null`, which is the *same* function the reducer
 * validates `chooseResearch` with. A node this screen lets you press is a node
 * the reducer accepts; a node it dims explains itself with the reducer's own
 * words. There is no second opinion about the rules anywhere in this file.
 *
 * Glanceable numbers (Entry VIII, ruled again 2026-09-09)
 * ------------------------------------------------------
 * Each node carries its cost and "~N turns" at the player's *current* science
 * rate, and **a thing a node unlocks carries its price and nothing else** — a
 * unit's hammers, a building's hammers, a project's rate, an improvement's
 * charges.
 *
 * A building's row used to carry `buildingYieldDelta` instead — "what this
 * building would add to your empire today, +3🔬 now" — and the user retired it
 * (`docs/flags.md` (mmm)): *"The buildings don't need yield previews, as they
 * need to be built in your empire."* A preview of a thing the player cannot
 * place from this screen was answering a question nobody had asked here, and
 * the building's own worth is the city panel's to state, beside the queue that
 * can actually buy it. `buildingYieldDelta` and `cityBaselines` stay in
 * `src/sim/tech.ts` with their tests; this screen simply stopped asking.
 *
 * What is left is **the technology's own yields**, and every one of them is
 * whole: a renewal's delta (irrigation's food on a farm), an ability that pays,
 * and a node's `techEffect` rules. Every figure on this screen goes through
 * `signedYield`/`yieldShows` (`src/sim/yieldFormat.ts`) or is an integer the
 * data itself carries — a cost in beakers, a cost in hammers, a turn count.
 * Nothing here prints a raw fold: after batch X a fold is a fraction, and the
 * user met the consequence on this very screen (*"unformatted floating point
 * values"*).
 *
 * **What that cost, and what it stopped costing.** The delta was the expensive
 * half of the chart by an order of magnitude — `foldCity` twice per city per
 * building, forty-odd buildings in the sky, so a dozen cities meant a thousand
 * folds to draw one screen, and the chart got heavier the longer a game ran.
 * With it gone an unlock line is a price lookup, so the revision-keyed
 * carry-over that used to protect it (`unlocksFrom`, `Pass.baselines`) is gone
 * too: `refreshNodes` rebuilds the little lists outright and the whole repaint
 * is cheaper than the memo's own bookkeeping used to be.
 *
 * A chart that travels sideways
 * -----------------------------
 * The screen is a dependency chart on a horizontally scrolling stage, not a
 * list of ages: a node's column is `techColumn` — `techDepth` re-based so
 * prerequisites behind it — and the row hand-authored in `data/techs.json` (the
 * lane principle is written down in `techData.ts`) is the **order** it stacks in
 * inside that column. So a chain reads as a chain, left to right, and the ages
 * are demoted to what they always were: an annotation, painted as dim gilt
 * numerals behind the columns they happen to own (`techAgeBands`).
 *
 * The rows used to be *lanes* — one full-width grid track each — and that is
 * what the compaction of 2026-09-03 undid. Every column paid the height of every
 * lane, so a column holding three cards drew five empty tracks under them and
 * the sky was twelve hundred pixels tall to hold six. The user's drawing packs
 * each column instead and aligns only loosely across them ("there's space for a
 * node in between nodes in one column, because they're occupied in another
 * column"), so the field is now a positioned stage and `packChart` (`techFit.ts`)
 * decides where every card goes — pure arithmetic over the data and the measured
 * card heights, so the same tree lays out the same way every open.
 *
 * Travel is by drag, by wheel and by the arrow keys. On opening, the stage
 * jumps — no tween; the player asked to see the chart, not to watch it arrive —
 * to whatever they are researching, or to the leftmost thing they *could*
 * research if they are researching nothing.
 *
 * Sideways is the direction it *mostly* goes, and for a while it was the only
 * one: the wheel was turned across unconditionally, which was right for a chart
 * that fitted its window and was a trap for one that did not. The bottom lane of
 * a seven-lane sky sat below the fold of a 900px screen with no gesture that
 * would reach it. So the rule now asks the stage rather than assuming: the wheel
 * goes **down while there is down to go** and sideways otherwise, drag has
 * always moved both axes, `↑`/`↓` join `←`/`→`, and `centreOn` travels in both.
 * What made that livable is `fitPacked` (`techFit.ts`) — the chart is packed and
 * then, if it still overruns, shrunk toward `CHART_SCALE_MIN` — so the sky
 * usually has no down to go and the wheel behaves exactly as it always did.
 *
 * Reading one node's dependencies (the focus mode)
 * -----------------------------------------------
 * Forty-odd hairlines behind twenty-six cards is a sky, not a diagram, and the
 * complaint it earned was the fair one: you cannot tell which line is yours.
 * Hovering — or tabbing to — a node lights its own connectors solid and drops
 * the rest to a whisper, and rings the nodes at the other ends: gilt on what it
 * needs, parchment on what it opens. Nothing is added to the palette and no
 * layout moves; the chart just stops saying everything at once. It is bound on
 * the card rather than in CSS because the connectors are not descendants of the
 * node they belong to — they are one SVG behind all of them.
 *
 * Why the lines are drawn after layout
 * ------------------------------------
 * The connectors are one SVG behind the cards, and they are measured from the
 * cards themselves rather than from a hand-maintained coordinate table: the
 * chart is a grid that reflows with the window and with the length of a
 * building's name, and a diagram that had its own idea of where the nodes were
 * would drift the first time somebody resized. Measurement needs a laid-out
 * DOM, so it happens on the frame after the overlay is shown, and again on
 * resize while it is open. The SVG lives *inside* the scrolling field and is
 * measured in field coordinates, so scrolling moves the lines with the cards
 * for free — a diagram drawn in viewport coordinates would need repainting on
 * every scroll event and would still lag by a frame.
 *
 * The charter shelf (Scientific batch S10)
 * ----------------------------------------
 * A charter technology is a node only a charter's holder may research, and it
 * is not on the sky the user drew. It sits on a shelf at the foot of the
 * chart, under a dotted sepia rule, in the same columns and the same age
 * washes as the sky, one column right of its one ordinary parent, so its
 * column still sets its price (`docs/plans/mockups/charter-ux.html`, the
 * approved prototype). The rulings are `docs/plans/scientific-themes.md`
 * section 12:
 *
 *   - the shelf holds only the charter technologies this seat has drafted, and
 *     before the first one there is no shelf, no rule and no tab
 *     (`shelfTechs`);
 *   - the shelf is packed as a second field under the sky (`packShelf`,
 *     `stackFields` in `techFit.ts`), so the sky's own layout never moves, and
 *     `fitPacked` shrinks both together;
 *   - when no charter node is in view, a tab on the stage's foot says the
 *     shelf is there, with the count and an arrow, and a click travels to the
 *     nearest node and rings it (`updateTab`, `shelfTab`).
 *
 * Every price on this screen is the fold of the simulation's price list
 * (`techCostFor`, `techPriceList` in `techPrice.ts`), never the row's `cost`,
 * which since batch S0 is only the list's first line. The hover card prints
 * the list whenever it has more than one line. A charter node wears a seal
 * after its name, on the chart, in the plan strip and in the drawer.
 */

import { charterIconPath, charterWorkIcons } from '../art/charterWorkIcons';
import { buildingDef, isEmpireBuilding, isWonder } from '../sim/buildingData';
import { signedYield } from '../sim/yieldFormat';
import { readEmpire } from '../sim/readings';
import { buildingProductionCost, projectCost, unitProductionCost } from '../sim/cities';
import type { Command } from '../sim/commands';
import { type Game, dispatch } from '../sim/game';
import { improvementDef } from '../sim/improvementData';
import { projectBurstFor } from '../sim/projectData';
import { type GameState, type Player, bankedTowardTech, hasEndedTurn } from '../sim/state';
import { abilityConcept, abilityNote, renewalNote, techRuleClauses } from './techRuleWords';
import {
  availableTechs,
  dequeueResearchError,
  explainResearchPurchase,
  prereqsMet,
  queueTurns,
  researchError,
  researchPurchaseError,
  researchPlan,
  researchPlanWithout,
  turnsToTech,
} from '../sim/tech';
import {
  TECH_IDS,
  type TechAge,
  type TechAgeBand,
  type TechId,
  isCharterTech,
  liveUnlocks,
  techAgeBands,
  techColumnCount,
  techDef,
  techColumn,
} from '../sim/techData';
import { type TechGift, techGifts } from '../sim/techUnlocks';
import { isInUnitLine, unitDef } from '../sim/unitData';
import { orderDef } from '../sim/statecraftData';
import { describeTraitLines, EMPIRE_BUILDING_WORDS, faithPaysForGold } from '../sim/statecraft';
import {
  charterOpening,
  charterSealNode,
  chartLead,
  leadFigureOf,
  shelfTab,
  shelfTabLabel,
  shelfTechs,
  traitFaceNote,
  wearsLeadCorner,
} from './charterTech';
import { priceLineFigure, techCostFor, techPriceList } from './techPrice';
import { wantsMotion } from './motion';
import { addFieldIcon } from './fieldIcons';
import { AGE_NAMES, HAMMER, YIELD_GLYPH, turnsLabel } from './figures';
import { setYieldText } from './yieldMark';
import { createInfoCard } from './infoCard';
import { keywordNode, setDescriptorText } from './keywords';
import {
  CHART_SCALE_MIN,
  PACK_GAP_MAX,
  PACK_GAP_MIN,
  type PackCard,
  type PackedChart,
  type PackedShelf,
  fitColumns,
  fitPacked,
  leastChartScale,
  packChart,
  packShelf,
  stackFields,
} from './techFit';
import { LARGE_WINDOW_MIN_WIDTH } from './councilLayout';
import { BEAKER, researchProgress } from './researchProgress';
import { resourceMarkNode } from './resourceMark';
import { yieldElement as element } from './yieldMark';
import type { TechSuggestion } from './suggestions';
import { adviceBadge, adviceBlock, adviceChip } from './suggestionMarks';
import { noteSheetShown } from './modalShell';

/**
 * The smallest text the chart draws, in pixels, read from the page: every
 * element with words of its own inside `root`, at its computed size. Hidden
 * text (no box) is left out. The age numerals, painted large behind the
 * columns, are never the smallest, so they need no exception.
 */
function smallestTextPx(root: HTMLElement): number {
  let smallest = Infinity;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const seen = new Set<Element>();
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (parent === null || seen.has(parent) || (node.textContent ?? '').trim() === '') continue;
    seen.add(parent);
    if (parent.getClientRects().length === 0) continue;
    const size = Number.parseFloat(getComputedStyle(parent).fontSize);
    if (size > 0 && size < smallest) smallest = size;
  }
  return smallest;
}

/**
 * ÆRA I … IV — the ages, in the numerals the specimen sets them in. Their names
 * are `AGE_NAMES` in `figures.ts`, which the age plate reads too.
 */
const AGE_NUMERALS: Record<TechAge, string> = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V' };

const GIFT_ICON = {
  unit: 'Fortify',
  building: 'Buildings',
  project: 'Project',
  improvement: 'Improvement',
  ability: 'Faith',
  renewal: 'Renewal',
  buildingTileYield: 'Renewal',
  techEffect: 'Faith',
} satisfies Record<Exclude<TechGift['kind'], 'reveal'>, string>;

/** How a gift's mark is drawn: which class the small box beside it wears. */
const GIFT_MARK: Record<TechGift['kind'], string> = {
  unit: 'is-unit',
  building: 'is-building',
  // A project is a thing a city builds, so it wears the build mark: what
  // separates it from a building is that it repeats, and the row's own glyph
  // (↻) and note carry that.
  project: 'is-building',
  improvement: 'is-improvement',
  ability: 'is-ability',
  reveal: 'is-reveal',
  renewal: 'is-renewal',
  buildingTileYield: 'is-renewal',
  // A rule is not a thing, and it wears the ability mark for that reason: what
  // an empire gains here is a *verb the world does differently*, which is the
  // same kind of news as being allowed to embark.
  techEffect: 'is-ability',
};

/**
 * Which Compendium entry a gift's name points at, or `null` for a gift the
 * reference book has no page about.
 *
 * The address is the book's own (`compendiumId` — `section:id`), composed here
 * rather than imported, because the gift union is `techUnlocks.ts`'s and the
 * mapping from one to the other is a fact about *this card*. A building is on
 * one of two shelves and `isWonder` is the split, exactly as it is in the
 * describers' `buildingWords`; a renewal names the thing being renewed, which is
 * what a reader clicking it wants to read about.
 *
 * Two kinds answer `null` on purpose. A **project** has no shelf yet, and an
 * **ability** is a verb rather than a thing — "Clear Forest" is not an entry,
 * and a link that opened the wrong page would be worse than a plain word.
 */
function giftEntryId(gift: TechGift): string | null {
  switch (gift.kind) {
    case 'unit':
      return `unit:${gift.id}`;
    case 'building':
    case 'buildingTileYield':
      return `${isWonder(gift.id) ? 'wonder' : 'building'}:${gift.id}`;
    case 'improvement':
    case 'renewal':
      return `improvement:${gift.id}`;
    case 'reveal':
      return `resource:${gift.id}`;
    // A verb whose rule is a game term links to that term's page (batch TT3,
    // Siege). Any other verb has no page of its own.
    case 'ability': {
      const concept = abilityConcept(gift);
      return concept === null ? null : `concept:${concept}`;
    }
    case 'project':
    // A node's own rules have no shelf of their own in the book — the node does,
    // and clicking the node you are already reading is not a link.
    case 'techEffect':
      return null;
    default: {
      const unhandled: never = gift;
      void unhandled;
      return null;
    }
  }
}

/** A gift's name as a keyword, wearing the row's own class as well. */
function nameKeyword(entryId: string, name: string): HTMLElement {
  const node = keywordNode(entryId, name);
  node.classList.add('info-card-gift-name');
  return node;
}

/**
 * The sentence each kind of gift is introduced by, in the card's list, or
 * `null` for a kind this card **does not print at all**.
 *
 * `null` is one entry today and it is a decision rather than a gap (the playtest
 * notes, 2026-09-03): "Buildings pay new ground" was a heading over a fact about
 * a *building*, told on the card of a technology, where the building's own
 * Compendium entry is the shelf a player goes to when they want to know what a
 * granary does. So the tech card stops saying it and the book says it instead;
 * the gift kind itself stays, because the book reads the same list.
 *
 * `giftHeading` is the one reader of this table.
 */
const GIFT_HEADING: Record<TechGift['kind'], string | null> = {
  unit: 'Units',
  building: 'Buildings',
  project: 'City projects',
  improvement: 'Workers may build',
  // Batch W1 (`docs/flags.md` item (lllllll)): one heading for every ability.
  // Until then the heading named who gains the verb ("Workers and settlers
  // may", "Soldiers may", "Your cities may"), and since batch TT3 each ability
  // line names its own subject ("Soldiers cross coast and lakes"), so the
  // heading said it twice. The heading stays as a kind, like "Units", so an
  // ability line does not sit under "Workers may build".
  ability: 'Abilities',
  reveal: 'Reveals on the map',
  renewal: 'Improvements renewed',
  // Told by the building's own entry in the Compendium instead. See above.
  buildingTileYield: null,
  // The rules the node hands over. Deliberately not "Effects": what a player
  // gains is a change in how the world works, and the describers' short lines
  // (`describeTechRules`, batch TT3) are what follow the heading.
  techEffect: 'Changes the rules',
};

/**
 * How this gift is introduced on the hover card, or `null` when the card does
 * not print it.
 *
 * One function so the *grouping* and the heading are one decision: the card
 * opens a new shelf whenever this sentence changes (see `techCard`). Exported
 * so the UI suite can read the headings without a DOM.
 */
export function giftHeading(gift: TechGift): string | null {
  return GIFT_HEADING[gift.kind];
}

// --- the figures a gift is quoted at ----------------------------------------
//
// Four small composers, at module scope and exported, and the export is the
// point: the UI suite mounts no DOM (`test/ui/controls.test.ts`'s note), so a
// claim about what this screen *prints* can only be made against the strings it
// is built out of. These are those strings — the note beside a gift on the
// hover card, the note beside an unlock on a node's face — and
// `test/ui/techTreeFigures.test.ts` walks every gift of every technology
// through them to hold the rule the user gave the screen on 2026-09-09: **every
// figure on it is whole** (`docs/flags.md` (mmm)).
//
// They were closures inside `createTechTree` until that ruling. Nothing in them
// ever read the closure; they are arithmetic over a gift, the state and a seat.
// Batch TT3 moved the renewal's and the ability's words (`renewalNote`,
// `abilityNote`) to `techRuleWords.ts`, so that the Compendium prints the same
// words as this card.

/** One headline line on a node's face. See `techHeadlines`. */
export interface TechHeadline {
  /** The class the small box beside it wears (`GIFT_MARK`). */
  mark: string;
  /** What the box holds: the improvement's emoji, or the rule's `§`. */
  glyph: string;
  /**
   * The line's words. A renewal's is the improvement's name. A rule's is one
   * clause of `techRuleClauses`, a descriptor string that may hold keyword refs,
   * so it is printed through `setDescriptorText`.
   */
  name: string;
  /** The figures beside it (`renewalNote`), or empty for a rule. */
  note: string;
}

/**
 * **The bonuses a node hands over by itself, as the lines its face leads with**
 * (batch TT1, `docs/flags.md` (iiiiiii)).
 *
 * The user ruled that an unlock is obvious and a passive bonus is easy to miss,
 * cut most of the bonuses, and asked that each one kept be printed as the
 * technology's headline, in the place an unlock is printed. So the face prints
 * these before its traits, units and buildings: one line for each improvement
 * renewal, worded by `renewalNote`, and one line for each clause of the node's
 * own rules, worded by `techRuleClauses`. Since batch TT3 those are the
 * describers' short lines ("Workers +1 charge"), never prose written here. The
 * hover card and the Compendium lead with the same gifts because `techGifts`
 * lists them first.
 *
 * Exported and pure, like the figure composers above, so the UI suite can hold
 * the rule without a DOM.
 */
export function techHeadlines(id: TechId): TechHeadline[] {
  const lines: TechHeadline[] = [];
  for (const gift of techGifts(id)) {
    if (gift.kind === 'renewal') {
      lines.push({ mark: GIFT_MARK.renewal, glyph: gift.glyph, name: gift.name, note: renewalNote(gift) });
    } else if (gift.kind === 'techEffect') {
      for (const clause of techRuleClauses(gift.id)) {
        lines.push({ mark: GIFT_MARK.techEffect, glyph: gift.glyph, name: clause, note: '' });
      }
    }
  }
  return lines;
}

/**
 * The figures beside one gift, in the voice its kind is quoted in.
 *
 * Units and buildings are priced through the simulation's own evaluators, for
 * *this* player — a settler quoted here is quoted at what the next one would
 * actually cost, and a building at what its column has climbed to. A project
 * quotes its **rate**, because a repeatable item has no total; an improvement
 * quotes the charges it spends. A reveal costs nothing and says nothing; an
 * ability and a renewal cost nothing either, so they say what they *pay*.
 *
 * A building's line is a price and only a price since the ruling of 2026-09-09
 * — see the module docblock. `techEffect` is not here at all: a node's own
 * rules are sentences, one list item each, and `techRuleClauses` composes them.
 */
export function giftNote(gift: TechGift, state: GameState, playerId: number): string {
  switch (gift.kind) {
    case 'unit':
      return `${unitProductionCost(state, playerId, gift.id)}${HAMMER}`;
    case 'building':
    case 'buildingTileYield':
      return `${buildingProductionCost(gift.id, state, playerId)}${HAMMER}`;
    case 'project': {
      // The cost at the seat's age now, and the burst one completion pays. The
      // renown and the ten-turn effect are on the project's own card.
      const cost = projectCost(state, playerId, gift.id);
      const burst = projectBurstFor(gift.id, cost);
      return burst === null ? `${cost}${HAMMER}` : `${cost}${HAMMER} → ${burst.amount}${YIELD_GLYPH[burst.yield]}`;
    }
    case 'improvement':
      return `${improvementDef(gift.id).chargeCost} charge`;
    case 'ability':
      return abilityNote(gift);
    case 'renewal':
      return renewalNote(gift);
    case 'reveal':
    case 'techEffect':
      return '';
    default: {
      const unhandled: never = gift;
      void unhandled;
      return '';
    }
  }
}

// --- the plan, read four ways ------------------------------------------------
//
// The queue landed in the simulation as one list — `researching` and everything
// standing behind it (`researchPlan`, `src/sim/tech.ts`) — and this screen shows
// that list in three places at once: a numeral on every node that is in it, a
// line on the hover card, and the strip along the foot. All three are folds of
// the same list, and the four functions below are what they fold with, kept pure
// and exported so the rules can be asserted without a browser. Nothing here
// keeps a second opinion about the tree: `planDependants` asks the *reducer's*
// cascade what a removal would take with it, rather than walking `prereqs` a
// second time and drifting the first time that rule changes.

/**
 * Where this technology stands in the plan, counting the current research as 1,
 * or `null` for a node that is not in it at all.
 *
 * The whole of the numbered chips (user, playtest batch two: "show a numbered
 * icon clarifying what order it is in the queue"). A plan is head-first and its
 * head is what the beakers are pointed at, so 1 is always the thing being
 * researched now — which is what makes the numerals a schedule rather than a
 * list of things somebody clicked.
 */
export function planPlace(plan: readonly TechId[], techId: TechId): number | null {
  const at = plan.indexOf(techId);
  return at < 0 ? null : at + 1;
}

/**
 * Is there a *queue* here, as opposed to merely a current research?
 *
 * The user's own condition — "when a queue exists on the tech screen, show a
 * numbered icon" — and the reason it is a function rather than three `> 1`s: it
 * gates the numerals, the hover card's plan line and the strip at the foot, and
 * two of those agreeing while the third does not is a lone ① floating over a
 * node with no list anywhere to be first in.
 *
 * A plan of one is not a queue but a research, and the HUD's card at the
 * top-left has said which one since long before this screen had a strip.
 */
export function planIsQueue(plan: readonly TechId[]): boolean {
  return plan.length > 1;
}

/**
 * What else would leave the plan if this technology did — the transitive
 * dependants, in plan order.
 *
 * `dequeueResearch` drops a node **and everything behind it that only made
 * sense because of it**, so a × that promised to remove one row and removed
 * four would be the interface lying about a command it is about to send. The
 * answer is the difference between the plan and `researchPlanWithout`, which is
 * the reducer's own routine: there is no copy of the cascade here to fall out
 * of step with it.
 *
 * Empty for a technology the plan does not hold, which is also the case the ×
 * is never drawn for.
 */
export function planDependants(plan: readonly TechId[], techId: TechId): TechId[] {
  if (!plan.includes(techId)) return [];
  const kept = researchPlanWithout(plan, techId);
  return plan.filter((id) => id !== techId && !kept.includes(id));
}

/**
 * The sentence a chip's × carries: what pressing it would cost.
 *
 * Two shapes, because a player is in two different situations. Dropping the
 * last row of a plan is exactly what it looks like; dropping a row with things
 * standing on it is not, and the ones that go with it are **named** rather than
 * summarised — "and what depends on it" alone would leave the player to work out
 * which of the six chips it meant.
 */
export function dequeueTitle(plan: readonly TechId[], techId: TechId): string {
  const name = techDef(techId).name;
  const dependants = planDependants(plan, techId);
  if (dependants.length === 0) return `Removes ${name} from the plan`;
  const named = dependants.map((id) => techDef(id).name).join(', ');
  return `Removes ${name} and what depends on it: ${named}`;
}

/**
 * The command a click on a node sends: aim, or — with shift down — add.
 *
 * The unshifted form deliberately **omits `queue`** rather than writing
 * `'replace'`. An absent mode *is* replace (see `ChooseResearchCommand`), so a
 * plain click writes byte-for-byte the log entry this screen has always written
 * and every save made before the queue existed still replays against it. Shift
 * is the second destination rather than the second mind, and it is the only
 * thing on this screen that names the mode at all.
 */
export function chooseResearchCommand(
  playerId: number,
  techId: TechId,
  append: boolean,
): Command {
  return append
    ? { type: 'chooseResearch', playerId, techId, queue: 'append' }
    : { type: 'chooseResearch', playerId, techId };
}

export interface TechTree {
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  /** Rebuilds the chart if it is open, and always refreshes the drawer's research section. */
  render(): void;
  /**
   * Opens the chart centred on one technology, with a ring around its node for
   * a moment (Scientific batch S10). The door of the `openTech` notification:
   * the toast that says a drafted charter opened a technology. A technology the
   * chart is not drawing (a charter this seat has not drafted) simply opens
   * the chart where it would open anyway.
   */
  openAt(tech: TechId): void;
  /** Unbinds the window listeners. See the dispose method's docblock. */
  dispose(): void;
}

interface TechTreeOptions {
  signal?: AbortSignal;
  /** The full-screen overlay. Hidden with the `hidden` attribute while closed. */
  overlay: HTMLElement;
  /**
   * The scrolling stage. Emptied and rebuilt per render; the chart's field is
   * built inside it, and this element is what pans.
   */
  chart: HTMLElement;
  /** The overlay's own × button. */
  closeButton: HTMLElement;
  /**
   * The strip along the foot of the sheet: the research plan, head first.
   *
   * Emptied and rebuilt per render, and `hidden` while the plan is one node
   * long — a strip that said "① Pottery" and nothing else would be the research
   * card's job done worse. A *sibling* of the stage rather than something
   * floating over it, so `layoutField` measures the height the chart actually
   * has left; see `renderPlanStrip`.
   */
  planStrip: HTMLElement;
  /**
   * The head's caption line — normally how to travel the chart, and for a beat
   * and a half after a refused click, the reducer's own sentence.
   *
   * This screen is full-window, so the context card the rest of the game says
   * "no" in is behind it. Rather than open a second channel, the refusal takes
   * the one line in the head that is already there for saying things quietly.
   * See `refuse`.
   */
  hintLine: HTMLElement;
  /**
   * The corner panel's Research row (`#hud-research`, the HUD's research card
   * until batch UX3). The whole row is a button: it opens this screen, and it
   * is where what is being learnt is written between visits. See
   * `renderStatus`.
   */
  statusCard: HTMLButtonElement;
  /** The technology's name, or the prompt to pick one. */
  statusName: HTMLElement;
  /**
   * The progress bar: its `--progress` custom property is its width. Optional
   * since batch SS2: the corner panel draws its own bar beside the name, from
   * the same `researchProgress`, and has no second one.
   */
  statusDial?: HTMLElement;
  /** The technology's glyph, before its name. Optional for `statusDial`'s reason. */
  statusGlyph?: HTMLElement;
  /** Turns left, after the figures. Optional for `statusDial`'s reason. */
  statusBoss?: HTMLElement;
  /** The mono figures: banked over cost. */
  statusFigures: HTMLElement;
  getGame: () => Game;
  localPlayerId: () => number;
  /** Called after a command lands, so the rest of the page catches up. */
  onChanged: () => void;
  /**
   * A command this screen sent, and what the reducer said — accepted or not.
   *
   * `main.ts` hands it `controls.reportCommand`. Optional like `onOpen`: a page
   * that mounts the chart without a board (there is none today) simply has no
   * listener.
   */
  onCommitted?: (command: Command, result: ReturnType<typeof dispatch>) => void;
  /**
   * The chart folded away — by any of its five doors. `onOpen`'s twin; see
   * `setOpen`, which is the one place either fires.
   */
  onClose?: () => void;
  /**
   * Called as this screen opens, so whatever else was up can get out of the way.
   *
   * The same hook the HUD's popovers take, and it exists for the same reason:
   * two full-screen surfaces at the same z-index are not a layering question,
   * they are one of them being invisible. There is now a second one (the
   * Abacus), so each closes the other on the way in.
   */
  onOpen?: () => void;
  /**
   * The strip of suggestions at the foot, beside the plan (the user's ruling of
   * 2026-11-26). A sibling of the plan in `.tech-foot`, so the plan can never
   * run into it. Optional: a page without suggestions draws none.
   */
  adviceStrip?: HTMLElement;
  /**
   * The technologies to suggest for this seat, best first (`techSuggestions`
   * in `suggestions.ts`, with the bots' ranking when one is in hand). Empty
   * while the switch is off. Asked once a render, never on hover.
   */
  suggestTechs?: (state: GameState, seat: number) => readonly TechSuggestion[];
  /**
   * The switch's state, as part of what a render drew for: turning it on or
   * off repaints the chart although the state has not moved. A ranking that
   * arrives on its own is not in it, so it waits for the next repaint the
   * player causes and never moves the chart under the pointer.
   */
  adviceStamp?: () => string;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * How long a refused choice stays in the head's caption line.
 *
 * The same beat and a half `controls.ts` gives a refused order, and typed here
 * rather than imported because the two screens share a *convention* and not a
 * module — reaching into the board's controller for a duration would be this
 * overlay depending on the surface it is drawn over.
 */
const REFUSAL_MS = 1800;

/**
 * Night at the right-hand end of the chart, in pixels.
 *
 * The field's own trailing padding when it was a grid, kept as a length now that
 * the field is sized by arithmetic: without it the last column ends flush with
 * the scroll extent and the deepest technology in the tree reads as clipped
 * rather than as the end of the chart.
 */
const TRAILING_AIR = 22;

/**
 * How long a node wears its ring where the charter toast or the shelf's tab
 * lands (Scientific batch S10): the stylesheet's three rings of 1.5 seconds.
 */
const RING_MS = 4500;

/**
 * The parts of a node card that the *state* decides, kept so that a render can
 * write over them instead of building twenty-seven new cards.
 *
 * The chart used to be rebuilt from scratch whenever anything changed, which
 * meant that aiming the beakers at a different star threw away every card, every
 * connector and both layout passes and made them again — twice over, since the
 * click's own render is followed by the host's (`onChanged`). It was slow the
 * way a screen is slow when it has to be *redrawn to be read*, and it got slower
 * with every city founded, because most of what a card cost was what it said
 * about the empire — the building delta, retired since (module docblock).
 *
 * So a card is built once and repainted after that. What is in here is exactly
 * what can change without the chart itself changing: the researched star, the
 * "~Nt", the progress bar, the plan numeral, the refusal a screen reader hears,
 * and `choosable` — which the click handler reads *through this record* rather
 * than off a closure, because a closure would still hold the answer the card was
 * built with. Everything else on a card (its name, its glyph, its epigram, its
 * grid cell) is a fact about the tree and never moves.
 */
interface NodeFace {
  card: HTMLButtonElement;
  /** The row the researched star hangs on the end of. */
  head: HTMLElement;
  star: HTMLElement;
  /** The mono line the cost and the estimate share. */
  figures: HTMLElement;
  /**
   * The price on the face: the fold of the price list (`techCostFor`). Painted
   * rather than built once, because a card seated or unseated moves it (The
   * Commonplace Book takes 15% off a charter technology).
   */
  cost: HTMLElement;
  turns: HTMLElement;
  bar: HTMLElement;
  fill: HTMLElement;
  progress: HTMLElement;
  place: HTMLElement;
  /** The line only a screen reader hears: why this star cannot be pressed. */
  refusal: HTMLElement;
  /**
   * The suggestion's badge at the top right, or `null` while the node has none.
   * Made afresh when the kind changes, since the kind is its class and its words.
   */
  badge: HTMLElement | null;
  /**
   * The unlock list. Replaced rather than repainted, because it is the one part
   * of a card whose *shape* changes with the empire — see `refreshNodes`.
   */
  unlocks: HTMLElement;
  choosable: boolean;
}

/**
 * What one render already knows, so that twenty-seven stars do not each go and
 * ask the empire for it again.
 *
 * `rate` is the whole reason this exists. `playerScience` sums `foldCity` over
 * every city an empire holds, and the chart wanted it once per node (through
 * `turnsToTech`), once more for the current node's bar, once for the strip's
 * schedule and once for the HUD's card — thirty readings of one number, each of
 * them a sweep of the whole empire. It is now read **once**, in `beginPass`, and
 * handed down; `turnsToTech` and `queueTurns` take it as a parameter precisely so
 * that the figure on a node is still that function's own answer (hard rule 5)
 * rather than something this screen worked out beside it.
 *
 * The rest is here because it is asked of every node too and is free to carry.
 */
interface Pass {
  state: GameState;
  playerId: number;
  player: Player | undefined;
  /** Beakers a turn, read once. */
  rate: number;
  plan: readonly TechId[];
  ended: boolean;
  /**
   * The lead, read once a render: the technologies this seat knows that no
   * empire it has met knows (feature B, batch S3). `null` while the seat has
   * met no rival; see `chartLead`.
   */
  lead: readonly TechId[] | null;
  /** The suggestions, asked once a pass and only when a printer wants them. See `suggestionsNow`. */
  suggestions: readonly TechSuggestion[] | null;
}

export function createTechTree(options: TechTreeOptions): TechTree {
  const {
    overlay,
    chart,
    closeButton,
    planStrip,
    hintLine,
    statusCard,
    statusName,
    statusDial,
    statusGlyph,
    statusBoss,
    statusFigures,
    getGame,
    localPlayerId,
    onChanged,
    onCommitted,
    onClose,
    onOpen,
    adviceStrip,
    suggestTechs,
    adviceStamp,
  } = options;

  let open = false;
  let restoreTo: HTMLElement | null = null;
  /** Where each node card ended up, so the sight-lines can be measured. */
  const cards = new Map<TechId, HTMLButtonElement>();
  /** The mutable face of each card, so a render can repaint rather than rebuild. */
  const faces = new Map<TechId, NodeFace>();
  /**
   * Every connector and the two nodes it joins, kept because the focus mode
   * asks a question of a *line* ("is either end the node under the pointer?")
   * that the drawn `d` attribute cannot be asked. Rebuilt with the lines.
   */
  const connectors: { path: SVGPathElement; from: TechId; to: TechId }[] = [];
  /** The one SVG the connectors live in, kept so the focus mode can dim it. */
  let lines: SVGSVGElement | null = null;
  /** The node the chart is currently reading out, or none. */
  let reading: TechId | null = null;
  /** The timer that takes a ring off a node. See `ringNode`. */
  let ringTimer = 0;

  // --- what one render knows -----------------------------------------------

  /**
   * The pass in hand. Written by `beginPass` and by nothing else, and read by
   * every printer on this screen — the nodes, the strip, the hover card and the
   * drawer's research section, which is what stops the four of them quoting four
   * separately-summed science rates.
   */
  let pass: Pass | null = null;

  /** Every displayed estimate uses the same city science total as the empire drawer. */
  function beginPass(): Pass {
    const { state } = getGame();
    const playerId = localPlayerId();
    const player = state.players[playerId];
    const plan = player ? researchPlan(player) : [];
    pass = {
      state,
      playerId,
      player,
      rate: readEmpire(state, playerId).cityScience,
      plan,
      ended: hasEndedTurn(state, playerId),
      lead: chartLead(state, playerId),
      suggestions: null,
    };
    return pass;
  }

  /**
   * The suggestions for this pass, asked the first time a printer wants them:
   * the nodes, the hover card and the strip read one list. A closed chart
   * never asks, so the drawer's research section costs nothing more.
   */
  function suggestionsNow(): readonly TechSuggestion[] {
    const now = passNow();
    now.suggestions ??= suggestTechs?.(now.state, now.playerId) ?? [];
    return now.suggestions;
  }

  /**
   * The pass, or a fresh one — for the hover card, which is raised long after
   * the render that built the star under it and has no render of its own.
   */
  function passNow(): Pass {
    return pass ?? beginPass();
  }

  /**
   * Sends one of this screen's commands.
   *
   * The **only** place this module dispatches. It used to also keep a memo
   * honest — the unlock lines under the stars were carried across renders and
   * re-priced against `GameState.revision`, and this screen's own two commands
   * (aim the beakers, drop a row from the plan) were counted in so a click did
   * not re-price forty buildings against every city. **That memo is gone with
   * the delta it protected** (the ruling of 2026-09-09, see the module
   * docblock): an unlock line is a price lookup now, and a bookkeeping entry
   * for it would cost more than rebuilding the little list.
   */
  function send(command: Command): ReturnType<typeof dispatch> {
    const result = dispatch(getGame(), command);
    // This screen dispatches for itself (see above), so it reports for itself
    // too — `controls.reportCommand`, the same seam the board's own funnel
    // ends on. Without it a listener that watches what the player *does*
    // never hears the one command this screen exists to send.
    onCommitted?.(command, result);
    return result;
  }

  // --- saying no -----------------------------------------------------------

  /** The travel hint as the document wrote it, so a refusal can be taken back. */
  const hintText = hintLine.innerHTML;
  /** The timer that puts it back. */
  let refusalTimer = 0;

  /**
   * Speaks the reducer's own refusal, briefly, in the head's caption slot.
   *
   * Every refusal on this screen is the reducer's sentence and not this
   * module's: a node's `disabled` and a chip's × are both derived from the very
   * error functions the commands validate with, so a click that is nonetheless
   * refused means the board moved under the player — a technology finished by a
   * ruin between the render and the press. That is rare and it is *news*, so it
   * is said rather than swallowed, which is what the old `if (!ok) return` did.
   *
   * The caption slot rather than the context card at the bottom of the screen
   * for the plainest of reasons: this overlay covers that card. `NOTICE_MS`
   * matches `controls.ts` so a "no" lasts the same beat and a half wherever the
   * player meets one.
   */
  function refuse(text: string): void {
    hintLine.textContent = text;
    hintLine.classList.add('is-refusing');
    window.clearTimeout(refusalTimer);
    refusalTimer = window.setTimeout(() => {
      hintLine.innerHTML = hintText;
      hintLine.classList.remove('is-refusing');
    }, REFUSAL_MS);
  }

  /**
   * Light one node's dependencies and hush everything else.
   *
   * Three writes and no layout: the SVG takes a class that dims every line
   * *not* marked, the node's own lines take that mark, and the nodes at the far
   * ends take a ring — `is-prereq` for what it waits on, `is-heir` for what
   * waits on it. `null` puts the sky back.
   *
   * Idempotent by the early return, because a pointer crossing a card's border
   * raises enter and leave in pairs and a card that re-lit on every one of them
   * would flicker.
   */
  function readNode(id: TechId | null): void {
    if (reading === id) return;
    reading = id;
    lines?.classList.toggle('is-reading', id !== null);
    for (const { path, from, to } of connectors) {
      path.classList.toggle('is-lit', id !== null && (from === id || to === id));
    }
    const needs = id === null ? [] : techDef(id).prereqs;
    for (const [other, card] of cards) {
      card.classList.toggle('is-prereq', needs.includes(other));
      card.classList.toggle('is-heir', id !== null && techDef(other).prereqs.includes(id));
    }
  }

  // --- one node ------------------------------------------------------------

  /**
   * How many unlock rows a node card shows before it stops listing and counts.
   *
   * **Two**, since the compaction of 2026-09-03. The face used to print every
   * unlock a technology had, which is what made the cards tall enough that eight
   * lanes of them could not fit any window — and most of that list was not being
   * read on the card anyway: a player scanning the sky is deciding *which star*,
   * and the full ledger with live prices is one hover away on the info card
   * (`techCard`), which prints the units, the buildings, the reveals, the
   * renewals and the epigram. So the face keeps the two lines that answer "what
   * is this for" and the rest becomes a count.
   */
  const FACE_UNLOCKS = 2;

  /**
   * The small marks under a node's name: what it hands over, in at most two
   * lines and then a count.
   *
   * **The node's own bonus leads** (batch TT1): a renewal or a rule the node
   * hands over by itself is its headline (`techHeadlines`), printed where an
   * unlock is printed and ahead of every unlock, because it is the line a player
   * would otherwise miss.
   *
   * A unit wears its own glyph — the same letter the board draws on its disc —
   * and a building wears the build mark; **both rows say what the thing costs,
   * and nothing else** (the ruling of 2026-09-09, module docblock). The
   * building's row carried a live yield delta until then and a preview of a
   * thing that has to be built somewhere is not what a player is deciding here.
   *
   * **Units first, and that is the ranking rather than the file's order**: a
   * unit is the decision a technology is usually being taken *for*, and a card
   * that spent both its lines on granaries while a swordsman went into "+3 more"
   * would be hiding the answer. Everything the trim leaves out is on the hover
   * card, in full and with the same live prices.
   */
  function renderUnlocks(id: TechId): HTMLElement {
    const { state, playerId } = passNow();
    const list = element('ul', 'tech-unlocks');
    // The live lists: a retired row is not a gift (`liveUnlocks`).
    const { units, buildings } = liveUnlocks(id);
    // **The headline first** (batch TT1): the node's own bonuses, in the
    // describers' words. The words go through `setDescriptorText` unlinked,
    // because the face is a button and a keyword inside it must not be a link.
    const headlines = techHeadlines(id);
    const shownHeadlines = headlines.slice(0, FACE_UNLOCKS);
    for (const headline of shownHeadlines) {
      const row = element('li', 'is-headline');
      const mark = element('span', `tech-mark is-headline ${headline.mark}`);
      setYieldText(mark, headline.glyph);
      row.append(mark);
      const name = element('span', 'tech-unlock-name');
      setDescriptorText(name, headline.name, { linked: false });
      row.append(name);
      if (headline.note) row.append(element('span', 'tech-unlock-note is-headline', headline.note));
      list.append(row);
    }
    // **A line trait comes next** (Scientific batch S10): it is the whole of
    // what Casting or Mechanics gives. It shows its name and its bonus where an
    // unlock shows a price, because a trait changes no price; the ability is
    // on the hover card, in the describers' words.
    const traits = techDef(id).traits ?? [];
    const shownTraits = traits.slice(0, Math.max(0, FACE_UNLOCKS - shownHeadlines.length));
    for (const trait of shownTraits) {
      const row = element('li');
      row.append(element('span', 'tech-mark is-trait', unitDef(trait.line).glyph));
      row.append(element('span', 'tech-unlock-name', trait.name));
      const note = traitFaceNote(trait);
      if (note) row.append(element('span', 'tech-unlock-note is-trait', note));
      list.append(row);
    }
    // The face's budget, spent on the headline, then traits, then units, then
    // buildings. `more` is what the count line says and is a fact about the
    // *whole* list, not about whichever part was reached first.
    const budget = Math.max(0, FACE_UNLOCKS - shownHeadlines.length - shownTraits.length);
    const shownUnits = units.slice(0, budget);
    const shownBuildings = buildings.slice(0, Math.max(0, budget - shownUnits.length));
    const more =
      headlines.length +
      traits.length +
      units.length +
      buildings.length -
      (shownHeadlines.length + shownTraits.length + shownUnits.length + shownBuildings.length);

    for (const unit of shownUnits) {
      const def = unitDef(unit);
      const row = element('li');
      row.append(element('span', 'tech-mark is-unit', def.glyph));
      row.append(element('span', 'tech-unlock-name', def.name));
      // Priced for *this* player, through the simulation's own evaluator: a
      // settler quoted here is quoted at what the next one would actually cost.
      row.append(
        element(
          'span',
          'tech-unlock-note',
          `${unitProductionCost(state, playerId, unit)}${HAMMER}`,
        ),
      );
      list.append(row);
    }

    for (const building of shownBuildings) {
      const def = buildingDef(building);
      const row = element('li');
      // An empire building wears the block filled (the user, 2026-11-19: "make
      // sure the tech tree notes this"). The face has no room for the label
      // beside a long name and its price, so the label is on the hover card.
      const empire = isEmpireBuilding(building);
      const mark = element('span', empire ? 'tech-mark is-building is-empire' : 'tech-mark is-building', '▣');
      if (charterWorkIcons[building]) {
        const icon = document.createElement('img');
        icon.src = charterIconPath(building);
        icon.alt = '';
        icon.width = icon.height = 16;
        mark.replaceChildren(icon);
      }
      row.append(mark);
      row.append(element('span', 'tech-unlock-name', def.name));
      // Its price, for *this* player — the column the unlocking tech stands in
      // has already climbed by the time a late node is read (`docs/production-costs.md`).
      row.append(
        element(
          'span',
          'tech-unlock-note',
          `${buildingProductionCost(building, state, playerId)}${HAMMER}`,
        ),
      );
      list.append(row);
    }

    // "▸ +3 more" — one line, no marks, and deliberately not a control: it is a
    // pointer at the hover card rather than a disclosure, because a card that
    // grew when it was clicked would move every connector measured off it.
    if (more > 0) {
      const row = element('li', 'tech-unlocks-more');
      row.append(element('span', 'tech-unlock-note', `▸ +${more} more`));
      list.append(row);
    }
    return list;
  }

  // Keep this label open while the player moves to a link inside it.
  const info = createInfoCard({ signal: options.signal, className: 'info-card', sticky: true });

  /**
   * What a node's own rules do, in the words the row itself was written in.
   *
   * One line of delegation, and the module it delegates to is the point:
   * `techRuleClauses` is the *one* answer to this question, and the Compendium's
   * technology shelf asks the same function — so the card and the book cannot
   * come to say different things about the same node.
   *
   * What it returns changed in batch L1 (`docs/audit/legibility.md` §2): the
   * **generated rules**, with their figures in them, rather than the row's
   * numberless `note` — and, for a node whose rules run past the card's bar, one
   * *named rule* as a keyword ref into the Compendium's Rules shelf. The note
   * did not disappear; it moved under the rules in the book.
   */
  function techEffectClauses(gift: TechGift & { kind: 'techEffect' }): string[] {
    return techRuleClauses(gift.id);
  }

  /**
   * The whole of what a node hands over, which is more than a node card holds.
   *
   * The card in the chart lists the units and buildings, because those are what
   * a player is usually shopping for. This says the rest: the resources the
   * technology reveals (`isResourceVisible` — the ore was always in the ground,
   * and from the moment it is named it is also worth something, on the board and
   * in the panel), and the improvements already on the ground that quietly start
   * paying more. Both are gifts nobody would otherwise find out about except by
   * noticing a number had changed.
   *
   * Every figure in it comes from an evaluator that already exists —
   * `techGifts` for what, `unitProductionCost` for what a unit costs *this*
   * player, `turnsToTech` for the schedule — so this card cannot promise a
   * number some other surface disagrees with.
   */
  function techCard(id: TechId, anchor: HTMLElement): Node {
    const { state, playerId, player, rate, lead } = passNow();
    const def = techDef(id);
    const researched = player?.techsResearched.includes(id) ?? false;
    const charter = isCharterTech(id);
    // The price, as a list and its fold (Scientific batch S0's `explainTechCost`).
    // Every figure on this card that is a price is `price.total`, so the card and
    // the node's face cannot quote two prices.
    const price = player ? techPriceList(state, player, id) : null;
    const cost = price?.total ?? def.cost;
    const box = element('div');

    const head = element('div', 'info-card-head');
    const name = element('span', 'info-card-name');
    // The chart supplies the engraving. The floating card lives outside its tree.
    box.className = 'tech-reading';
    const stamp = anchor.style.getPropertyValue('--stamp');
    if (stamp) {
      const mark = element('span', 'tech-reading-stamp');
      mark.style.setProperty('--stamp', stamp);
      mark.setAttribute('aria-hidden', 'true');
      head.append(mark);
    }
    name.append(document.createTextNode(def.name));
    head.append(name);
    head.append(
      element('span', 'info-card-kind', `ÆRA ${AGE_NUMERALS[def.age]} · ${AGE_NAMES[def.age]}`),
    );
    box.append(head);

    // **A charter technology says so under its name** (Scientific batch S10),
    // with the seal it wears on the chart: the one fact that makes this node
    // different from every star in the sky.
    if (charter) {
      const sub = element('div', 'info-card-charter');
      sub.append(charterSealNode(), document.createTextNode('Charter technology · yours alone'));
      box.append(sub);
    }

    const figures = element('div', 'info-card-figures');
    figures.append(element('span', 'info-card-cost', `${cost}${BEAKER}`));
    // A researched node has no schedule left to quote; everything else is
    // measured against the pool, which is what makes the estimate on a node
    // three columns away an honest answer to "and if I went for that instead?".
    if (!researched) {
      figures.append(
        element('span', 'info-card-turns', turnsLabel(turnsToTech(state, playerId, id, rate))),
      );
      // Whole, like every figure on this screen: `playerScience` is a fold and
      // a fold is a fraction (batch X), so it is printed through `signedYield`
      // rather than interpolated raw. The user met the raw one here.
      figures.append(element('span', 'info-card-rate', `${signedYield(rate)}${BEAKER}/t`));
    }
    box.append(figures);

    // **The suggestion, first after the figures** (the user's ruling of
    // 2026-11-26): prominent, in the card's own type, and with no coloured bar.
    // The card is sticky, so its keywords are links.
    const advice = suggestionsNow().find((entry) => entry.tech === id);
    if (advice !== undefined) box.append(adviceBlock(advice.kind, advice.reason, { linked: true }));

    // **The price as a list** (Scientific batch S10), whenever it is more than
    // one line: the column and each card that changes it, then the total. A list of one line would only repeat the figure
    // above. The lines are the simulation's own, so they add up to the total.
    if (price !== null && price.lines.length > 1) {
      box.append(element('p', 'info-card-heading', 'The price'));
      const ledger = element('ul', 'info-card-ledger');
      price.lines.forEach((line, index) => {
        const row = element('li');
        row.append(element('span', 'info-card-ledger-label', line.label));
        row.append(element('span', 'info-card-ledger-figure', priceLineFigure(line, index)));
        ledger.append(row);
      });
      const total = element('li', 'is-total');
      total.append(element('span', 'info-card-ledger-label', 'Total'));
      total.append(element('span', 'info-card-ledger-figure', String(price.total)));
      ledger.append(total);
      box.append(ledger);
    }

    // The state of the node in one line: done, in hand, or the reducer's own
    // sentence about why not. `researchError` is the same function the node's
    // `disabled` is derived from, so the card and the card's button agree.
    //
    // Only the third of the three is a *lack*, so only the third wears
    // `wanting` — the vermilion italic every surface uses to say "you have not
    // got X" (the user, 2026-09-08). "Researched" and "Being researched" report
    // a state and stay in the line's own quiet ink, which is the whole of the
    // rule the sweep applied everywhere else.
    const problem = researchError(state, playerId, id);
    if (researched) {
      box.append(element('p', 'info-card-state', 'Researched'));
    } else if (player?.researching === id) {
      const progress = researchProgress(bankedTowardTech(player, id), cost, rate);
      box.append(
        element('p', 'info-card-state', `Being researched · ${progress.banked}/${progress.cost}`),
      );
    } else if (player && bankedTowardTech(player, id) > 0) {
      // **A node this empire has put beakers into and walked away from** (schema
      // 111): the progress is kept with the node, so the card that shows it is
      // the node's own. Ahead of the refusal, because "you have already paid for
      // some of this" is the more useful thing to say about a node the player is
      // looking at than "and you cannot start it yet".
      const progress = researchProgress(bankedTowardTech(player, id), cost, rate);
      box.append(
        element('p', 'info-card-state', `Set aside · ${progress.banked}/${progress.cost}`),
      );
    } else if (problem) {
      box.append(element('p', 'info-card-state wanting', problem));
    }

    // Which charter opened it, for a charter technology: the card that made
    // this node exist on this seat's chart.
    if (charter) {
      const opener = charterOpening(id, player);
      if (opener !== null) {
        box.append(element('p', 'info-card-state is-charter', `Opened by ${orderDef(opener).name}`));
      }
    }
    // **In the lead** (feature B, batch S3): no empire this seat has met knows
    // it. `lead` is `null` before the first meeting, so this says nothing then.
    if (lead !== null && lead.includes(id)) {
      box.append(
        element('p', 'info-card-state is-planned', 'In your lead: no empire you have met knows it'),
      );
    }

    // "3 in the plan · ~11 turns" — what the corner numeral means, spelled out
    // where there is room for words. The schedule is `queueTurns`, which is the
    // *cumulative* reading (the third node is paid for by what is left after the
    // first two, and no more than one technology lands per turn), so this is the
    // turn the plan actually delivers it on rather than the turn it would land
    // if the beakers were pointed at it alone — which is what the `~Nt` on the
    // node's own figures line already says.
    if (player && planIsQueue(researchPlan(player))) {
      const steps = queueTurns(state, playerId, rate);
      const at = steps.findIndex((step) => step.techId === id);
      if (at >= 0) {
        // An empire making no science has no schedule at all, and "~null turns"
        // is the shape of bug this says a sentence about instead.
        const turns = steps[at]!.turns;
        const when = turns === null ? 'no science being made' : `~${turns} turns`;
        box.append(element('p', 'info-card-state is-planned', `${at + 1} in the plan · ${when}`));
      }
    }

    // **What the node hands over, minus what the book says better.** A gift
    // whose heading is `null` is one this card deliberately does not carry (see
    // `GIFT_HEADING`), and it is filtered here rather than skipped inside the
    // loop so that "hands over nothing on its own" is asked of what will
    // actually be printed.
    const gifts = techGifts(id).filter((gift) => giftHeading(gift) !== null);
    // **Line traits** (Scientific batch S10): what a charter technology gives a
    // line of units, in the describers' words, and which of this seat's pieces
    // gain it when the technology lands.
    const traits = def.traits ?? [];
    if (traits.length > 0) appendTraits(box, id, researched);
    if (gifts.length === 0 && traits.length === 0) {
      box.append(element('p', 'info-card-state', 'Hands over nothing on its own'));
    }
    let heading: string | null = null;
    let list: HTMLElement | null = null;
    for (const gift of gifts) {
      // A new shelf opens whenever the heading changes. `techGifts` lists the
      // gifts of one kind together, so each kind gets one shelf.
      const said = giftHeading(gift)!;
      if (said !== heading) {
        heading = said;
        box.append(element('p', 'info-card-heading', said));
        list = element('ul', 'info-card-gifts');
        box.append(list);
      }
      // **A node's own rules are one line each** (the playtest notes,
      // 2026-09-03). The rule lines (`describeTechRules`) are already the lines a
      // player reads one at a time, so they become list items on the card's own list
      // rather than a run-on note joined with separators — which is what made
      // Daughter Cities overflow its card. Nothing else about the row changes:
      // the same mark opens each line, because each line is a rule this node
      // hands over.
      if (gift.kind === 'techEffect') {
        for (const clause of techEffectClauses(gift)) {
          const ruleRow = element('li');
          const ruleMark = element('span', `info-card-mark ${GIFT_MARK[gift.kind]}`);
          addFieldIcon(ruleMark, GIFT_ICON.techEffect);
          ruleRow.append(ruleMark);
          // **A descriptor, not a text node** (batch L1): a rule's clause carries
          // the vocabulary's own keyword marks — a building it names, and, where
          // the node's rules ran past the bar, the *named rule* itself, which is
          // a `[[rule:…]]` ref into the Compendium. This card is sticky, so the
          // keyword is live here exactly as the gift names beneath it are.
          const note = element('span', 'info-card-gift-note');
          setDescriptorText(note, clause);
          ruleRow.append(note);
          list?.append(ruleRow);
        }
        continue;
      }
      const row = element('li');
      // Keep the resource drawing for a reveal, and use the field icons for unlocks.
      const mark = element('span', `info-card-mark ${GIFT_MARK[gift.kind]}`);
      if (gift.kind === 'reveal') mark.append(resourceMarkNode(gift.id));
      else addFieldIcon(mark, GIFT_ICON[gift.kind]);
      row.append(mark);
      // **The one card whose keywords are live** (user ruling, 2026-08-28): the
      // card is sticky, so a pointer can reach the name and the Compendium can
      // be opened on it. A gift the book has no shelf for — a project, an
      // ability — is a plain span, because a dead link is worse than none.
      // A verb whose rule has a concept page (Siege, batch TT3) is a keyword
      // to that page, and it is the whole of its line.
      const entry = giftEntryId(gift);
      row.append(
        entry === null
          ? element('span', 'info-card-gift-name', gift.name)
          : nameKeyword(entry, gift.name),
      );
      // One composer for the whole union (`giftNote`), so this card and the
      // node's own unlock line cannot come to two prices for one building.
      const note = giftNote(gift, state, playerId);
      if (note) row.append(element('span', 'info-card-gift-note', note));
      list?.append(row);
      // **An empire building says so** (the user, 2026-11-19: "lets label these
      // as empire buildings everywhere in the game ... make sure the tech tree
      // and compendium note this"). A line of its own under the name, as a
      // trait's words are, so a long name is not cut to make room. The label is
      // a keyword: the Concepts page says what one is. Which rows count is the
      // row's own mark (`isEmpireBuilding`).
      if (gift.kind === 'building' && isEmpireBuilding(gift.id)) {
        const kind = element('li', 'info-card-gift-kind');
        kind.append(keywordNode(EMPIRE_BUILDING_WORDS.keyword, EMPIRE_BUILDING_WORDS.label));
        list?.append(kind);
      }
    }

    if (def.flavor) box.append(element('p', 'info-card-flavor', def.flavor));
    return box;
  }

  /**
   * The line traits a technology gives, on its hover card (Scientific batch
   * S10): one row per trait with the line's mark, its name and its face note,
   * then the trait's short lines (`describeTraitLines`, batch TT3), which name
   * the units the line reaches and what they gain: "Spearman to Pikeman +2
   * combat strength". A trait stays through every upgrade and changes no
   * price, so the heading says so once.
   *
   * Before the technology lands, a second list says which of this seat's
   * pieces will gain each trait, counted by type: "Onager · Catapult 3". A
   * count is a figure, so it is printed in the mono column, never in a
   * sentence.
   */
  function appendTraits(box: HTMLElement, id: TechId, researched: boolean): void {
    const { state, playerId } = passNow();
    const traits = techDef(id).traits ?? [];
    box.append(element('p', 'info-card-heading', 'Line traits · kept through every upgrade'));
    const list = element('ul', 'info-card-gifts');
    for (const trait of traits) {
      const row = element('li', 'is-trait');
      const mark = element('span', 'info-card-mark is-trait');
      addFieldIcon(mark, 'Fortify');
      row.append(mark);
      row.append(element('span', 'info-card-gift-name', trait.name));
      const note = traitFaceNote(trait);
      if (note) row.append(element('span', 'info-card-gift-note', note));
      list.append(row);
      for (const clause of describeTraitLines(trait)) {
        const words = element('li', 'info-card-trait-words');
        setDescriptorText(words, clause.text);
        list.append(words);
      }
    }
    box.append(list);
    box.append(element('p', 'info-card-state', 'No unit changes type or cost.'));
    if (researched) return;

    // The pieces that will gain each trait, by type, in `state.units` order.
    const gaining: { trait: string; type: string; count: number }[] = [];
    for (const unit of state.units) {
      if (unit.ownerId !== playerId) continue;
      for (const trait of traits) {
        if (!isInUnitLine(unit.type, trait.line)) continue;
        const name = unitDef(unit.type).name;
        const entry = gaining.find((held) => held.trait === trait.name && held.type === name);
        if (entry) entry.count += 1;
        else gaining.push({ trait: trait.name, type: name, count: 1 });
      }
    }
    if (gaining.length === 0) return;
    box.append(element('p', 'info-card-heading', 'When it lands, these gain the trait'));
    const gains = element('ul', 'info-card-gifts');
    for (const entry of gaining) {
      const row = element('li');
      row.append(element('span', 'info-card-mark is-trait', '+'));
      row.append(element('span', 'info-card-gift-name', `${entry.trait} · ${entry.type}`));
      row.append(element('span', 'info-card-gift-note', String(entry.count)));
      gains.append(row);
    }
    box.append(gains);
  }

  /**
   * Puts a mark on a card or takes it off, and does nothing when it is already
   * where it belongs.
   *
   * A node's face is a handful of marks that come and go — the researched star,
   * the estimate, the bar, the numeral, the refusal — and repainting means
   * asking about each of them rather than throwing the card away. `before` is
   * where the mark goes back in, so the order the card reads in is fixed by the
   * *call*, not by the order things happened to be added in.
   */
  function mark(el: HTMLElement, parent: HTMLElement, on: boolean, before?: Node | null): void {
    if (!on) {
      if (el.parentNode === parent) parent.removeChild(el);
      return;
    }
    if (el.parentNode !== parent) parent.insertBefore(el, before ?? null);
  }

  /** `el` if it is where a `mark` could insert before it, and `null` if not. */
  function inside(el: HTMLElement, parent: HTMLElement): Node | null {
    return el.parentNode === parent ? el : null;
  }

  /**
   * Everything about a star that the *state* decides, written onto a card that
   * already exists.
   *
   * The other half of `renderNode`, split out when the chart stopped rebuilding
   * itself on every click. Nothing here creates an element or reads the
   * document; it is class toggles, text and five marks moving in and out.
   */
  function paintNode(id: TechId, face: NodeFace): void {
    const { state, playerId, player, rate, plan, ended, lead } = passNow();
    const card = face.card;
    // The price this empire pays, which a seated card can move (Scientific
    // batch S0's fold). Painted here, not built once in `renderNode`.
    const cost = player ? techCostFor(state, player, id) : techDef(id).cost;
    setYieldText(face.cost, `${cost}${BEAKER}`);

    const researched = player?.techsResearched.includes(id) ?? false;
    const current = player?.researching === id;
    const place = planIsQueue(plan) ? planPlace(plan, id) : null;
    // Two readings of the same click, because there are two clicks: a plain one
    // aims the beakers (and queues whatever the target needs), a shifted one
    // adds to what is already lined up. Both are `researchError`, which is what
    // the reducer validates with, so a node this screen lets you press either
    // way is a node the reducer accepts that way.
    const problem = researchError(state, playerId, id);
    const appendProblem = researchError(state, playerId, id, 'append');
    const choosable = !ended && (problem === null || appendProblem === null);
    // Read by the click handler through this record rather than off a closure:
    // the card outlives the render that built it now, so a captured answer would
    // be the answer this star had the first time it was drawn.
    face.choosable = choosable;

    card.classList.toggle('is-researched', researched);
    card.classList.toggle('is-current', current);
    // **Locked is a fact about the tree, not about the command.** It used to
    // be `researchError !== null`, which was the same question until the queue
    // landed: pointing at a distant node stopped being a refusal (it queues the
    // prerequisites instead), so that reading quietly stopped dimming anything
    // at all and the chart lost the one mark that says how far off a node is.
    // `prereqsMet` is the question that was always meant.
    card.classList.toggle('is-locked', !researched && !current && !prereqsMet(state, playerId, id));
    // A node standing in the plan is lit whatever its prerequisites say: the
    // player has already decided about it, and a decision should not be drawn
    // in the same grey as ground nobody has looked at.
    card.classList.toggle('is-planned', place !== null);
    // **The gilt corner of the lead** (feature B, batch S3): a node no empire
    // this seat has met knows. `lead` is `null` before the first meeting, so
    // no corner then.
    card.classList.toggle('is-lead', wearsLeadCorner(lead, id));
    card.disabled = !choosable;

    mark(face.star, face.head, researched);

    // Cost, and what it would take from here. The pool pays for whichever node
    // it is aimed at, so "~N turns" is honest for a node that is not current.
    // The rate is the pass's — one sum of the empire, not one per star.
    const turns = turnsToTech(state, playerId, id, rate);
    setYieldText(face.turns, turns === null ? '—' : `~${turns}t`);
    mark(face.turns, face.figures, !researched);

    // **The bar belongs to whichever node holds the beakers** (schema 111).
    // It used to be the current node's alone, because the pool was one bank that
    // followed the aim and no other node could have anything in it. Progress is
    // kept with the node now, so a node the empire started and left still shows
    // what it has — which is the whole of what "kept, not lost" looks like on
    // the chart.
    const banked = player ? bankedTowardTech(player, id) : 0;
    const shows = player !== undefined && !researched && (current || banked > 0);
    if (shows && player) {
      // The same arithmetic the drawer's research section and the empire
      // panel's research bar draw, from the same helper: the bar on this node
      // and the bars at the top-left of the screen are one fact shown more
      // than once, and they must never round differently.
      const progress = researchProgress(banked, cost, rate);
      face.fill.style.width = `${(progress.fraction * 100).toFixed(1)}%`;
      setYieldText(face.progress, `${progress.banked} / ${progress.cost}`);
    }
    // In front of the unlock list, which is where they were built: the bar reads
    // as part of the node's figures and the list as what the figures buy.
    mark(face.bar, card, shows, face.unlocks);
    mark(face.progress, card, shows, face.unlocks);

    // The numeral, worn on the card's *corner* rather than set inside it: it is
    // a mark about the node — its place in a list that lives somewhere else —
    // and a figure in the body would read as one more of the node's own numbers.
    // Absolutely placed, so renumbering (a dequeue cascades, and several can
    // vanish at once) never reflows a lane, and appended last for the same
    // reason the refusal below is: the card is read out before it is annotated.
    if (place !== null) {
      setYieldText(face.place, String(place));
      // Spoken as a sentence, because "3" alone beside a technology's name is
      // the one thing on this card a screen reader cannot make sense of.
      face.place.setAttribute('aria-label', `${place} in the research plan`);
    }
    // In front of the refusal when there is one, so the two annotations keep the
    // order they are read in however they arrived: the numeral is a mark about
    // the star, the refusal is the last word about it.
    mark(face.place, card, place !== null, inside(face.refusal, card));

    // **The suggestion's badge**, at the node's top right (the user's ruling of
    // 2026-11-26): the kind's shape in its colour and no text. Absolutely
    // placed like the numeral, so it never reflows a lane; beside the numeral
    // when the node has one. It stays while its fact holds.
    const advice = suggestionsNow().find((entry) => entry.tech === id);
    if (face.badge !== null && face.badge.dataset.advice !== advice?.kind) {
      face.badge.remove();
      face.badge = null;
    }
    if (advice !== undefined && face.badge === null) face.badge = adviceBadge(advice.kind, 'node');
    if (face.badge !== null) mark(face.badge, card, true, inside(face.place, card) ?? inside(face.refusal, card));

    // Every disabled node says why, in the reducer's own words where there are
    // any: a star you cannot press and cannot ask about is a dead end.
    //
    // It stopped being a `title` when the hover card landed. The card says the
    // same sentence instantly and in this screen's own voice, and a native
    // tooltip would have arrived a second later, on top of it, saying less. So
    // the sentence is carried by a line only a screen reader reads — appended
    // to the card's own content rather than replacing it with an `aria-label`,
    // because a node's cost and its unlocks are worth hearing too. Last, so it
    // is heard after the node has been read out rather than before it has been
    // named.
    const refusal = problem ?? (choosable ? null : `You have ended turn ${state.turn}`);
    face.refusal.textContent = refusal ?? '';
    mark(face.refusal, card, refusal !== null);
  }

  /**
   * Builds one star: the half of a node that never changes, and one repaint.
   *
   * Everything the tree itself decides — the glyph, the name, the cost, the
   * epigram — is written once here. Everything the *state* decides is
   * `paintNode`'s, and the marks it moves are created here whether or not this
   * particular star wears one today, so that a repaint has something to put back.
   */
  function renderNode(id: TechId): HTMLElement {
    const def = techDef(id);

    const card = element('button', 'tech-node');
    card.type = 'button';
    // **A charter technology** (Scientific batch S10): the shelf's sepia node,
    // with the seal after its name. Everything else about it is any node's.
    const charter = isCharterTech(id);
    card.classList.toggle('is-charter', charter);

    const head = element('div', 'tech-node-head');
    // Glyph and name are one group, so `space-between` still puts only the
    // star (when there is one) at the far end rather than fanning three
    // children evenly across the row.
    const title = element('span', 'tech-node-title');
    title.append(element('span', 'tech-node-glyph', def.glyph));
    title.append(element('span', 'tech-node-name', def.name));
    if (charter) title.append(charterSealNode());
    head.append(title);
    card.append(head);
    const star = element('span', 'tech-node-star', '✦');
    star.setAttribute('aria-hidden', 'true');

    const figures = element('div', 'tech-node-figures');
    const cost = element('span', 'tech-node-cost');
    figures.append(cost);
    card.append(figures);
    const turns = element('span', 'tech-node-turns');

    const bar = element('div', 'tech-bar');
    const fill = element('div', 'tech-bar-fill');
    bar.append(fill);
    const progress = element('div', 'tech-node-progress');

    const unlocks = renderUnlocks(id);
    card.append(unlocks);
    // **The epigram is not on the face** (2026-09-03). It was two or three lines
    // of italic on every one of fifty cards — the single largest thing making
    // the sky taller than the window — and it is the one line on a node that was
    // said twice: `techCard` prints it on hover, where there is room for it to be
    // read rather than skimmed. The short-window rule that used to drop it
    // (`.is-compact`) went with it; there is nothing left for it to drop.

    const face: NodeFace = {
      card,
      head,
      star,
      figures,
      cost,
      turns,
      bar,
      fill,
      progress,
      place: element('span', 'tech-node-place'),
      refusal: element('span', 'sr-only'),
      badge: null,
      unlocks,
      choosable: false,
    };
    faces.set(id, face);
    paintNode(id, face);

    // Two gestures, one command. A plain click *aims* — the target's
    // unresearched prerequisites come with it and the whole list becomes the
    // plan — and a shifted one *adds*, keeping what is already lined up. Both
    // are the user's own words for the feature ("clicking a technology that
    // can't be researched will auto-queue all prerequisites. Holding shift will
    // add more technologies to the queue"), and neither is a lesson in the tree:
    // the expansion is `researchExpansion`'s, made by the reducer.
    card.addEventListener('click', (event) => {
      // `face.choosable` and not the answer this card was built with: the card
      // outlives its render now, so the closure would be a stale permission.
      if (!face.choosable) return;
      const result = send(chooseResearchCommand(localPlayerId(), id, event.shiftKey));
      if (!result.ok) {
        // The board moved under the click — say so rather than swallowing it.
        refuse(result.error);
        return;
      }
      // The card that was clicked is still the card that is there — the chart is
      // repainted rather than rebuilt — so the keyboard stays where the player
      // put it and nothing needs handing back.
      render();
      onChanged();
    });

    // Hover, on a node that may well be disabled. A disabled button raises no
    // pointer events in some browsers, so the card is bound and the reading it
    // gives is the whole point of a locked node: a chart you cannot read is not
    // a chart, and `pointer-events: auto` on `.tech-node:disabled` is what lets
    // this fire. It never traps the pointer — see `infoCard.ts`.
    info.bind(card, () => techCard(id, card));

    // The focus mode, on the same four moments the hover card would use if it
    // took the keyboard: a chart you can only read with a mouse is a chart half
    // the players cannot read. `focus`/`blur` rather than `focusin`/`focusout`
    // because a node card has no focusable children to bubble from.
    card.addEventListener('pointerenter', () => readNode(id));
    card.addEventListener('pointerleave', () => readNode(null));
    card.addEventListener('focus', () => readNode(id));
    card.addEventListener('blur', () => readNode(null));

    cards.set(id, card);
    return card;
  }

  // --- the chart -----------------------------------------------------------

  /** The field the cards are placed on, kept so measurement has an origin. */
  let field: HTMLElement | null = null;
  /**
   * The age washes and their labels, kept because they are positioned rather
   * than laid out: with the lane grid gone there is no track for a `1 / -1` span
   * to stretch across, so `layoutField` writes each band's left and width from
   * the column pitch every time that pitch moves.
   */
  const ages: { band: TechAgeBand; region: HTMLElement; label: HTMLElement }[] = [];
  /**
   * The last packed layout, kept for the one reader outside the packer:
   * `drawLines` bows the connectors `packChart` could not lay a card clear of.
   */
  let layout: PackedChart | null = null;
  /**
   * **The charter shelf this chart was built with** (Scientific batch S10): the
   * drafted charter technologies, in the rows' order, or empty before the first
   * charter (`shelfTechs`). Kept so a repaint can tell when a new charter has
   * joined the shelf, which needs the chart built again (see `render`).
   */
  let shelf: TechId[] = [];
  /**
   * The rule over the shelf and its label, kept because they are positioned:
   * `layoutField` writes their top from the packed sky's height. Both `null`
   * while the shelf is empty, because an empty shelf is drawn as nothing.
   */
  let shelfRule: HTMLElement | null = null;
  let shelfLabel: HTMLElement | null = null;

  /** Every node the chart draws: the sky, then the shelf. */
  function drawnIds(): TechId[] {
    return [...TECH_IDS, ...shelf];
  }

  // --- the plan strip ------------------------------------------------------

  /**
   * The plan along the foot of the sheet, head first: "① Pottery ~3t ×".
   *
   * The third fold of `researchPlan` on this screen, and the one that answers a
   * question the chart cannot: the numerals on the nodes say *which* order, and
   * this says the order itself, in one line, without the player having to find
   * six stars scattered over four columns to read it.
   *
   *   · **The schedule is `queueTurns`**, not `turnsToTech` per row. The costs
   *     accumulate against one pool, so a per-node reading would promise the
   *     whole plan arriving at once.
   *   · **Every × carries what it would take with it** (`dequeueTitle`), because
   *     `dequeueResearch` cascades and a button that removed four rows having
   *     said it would remove one is a button nobody presses twice.
   *   · **A × is greyed with the reducer's own sentence** — `dequeueResearchError`
   *     — for the same reason every other control in this game is.
   *
   * Hidden while the plan is one node long, which is the state every game
   * starts in and returns to: a strip holding only what the empire panel at
   * the top-left already says would be a second readout of one fact. Hiding is
   * the `hidden` attribute on a flex sibling of the stage, so the height goes
   * back to the chart — which is why this is called *before* `layoutField` runs.
   */
  /**
   * **The buttons that pay gold or faith to finish the current research**, under The
   * Longitude Prize (the `goldBuysResearch` rule, the Commerce Doctrines of
   * 2026-12-16). Built once and put in the head, before the close button.
   * Shown only while the seat holds the rule and is researching something.
   * Its label prints the price (`explainResearchPurchase`), and it is
   * disabled with the reducer's own sentence (`researchPurchaseError`) when
   * the bank cannot pay. The faith button shows only under The Commendams.
   */
  const buyButtons = (['gold', 'faith'] as const).map((currency) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tech-buy';
    button.hidden = true;
    closeButton.before(button);
    button.addEventListener(
      'click',
      () => {
        const { playerId } = passNow();
        // Gold is the command's default, so only faith is named.
        const result = send({ type: 'buyResearch', playerId, ...(currency === 'faith' ? { currency } : {}) });
        if (!result.ok) {
          refuse(result.error);
          return;
        }
        render();
        onChanged();
      },
      { signal: options.signal },
    );
    return { currency, button };
  });

  function renderBuyButton(): void {
    const { state, playerId, player, ended } = passNow();
    const price = player === undefined ? null : explainResearchPurchase(state, player);
    for (const { currency, button } of buyButtons) {
      button.hidden = price === null || price.science <= 0 ||
        (currency === 'faith' && !faithPaysForGold(state, playerId, 'goldBuysResearch'));
      if (price === null || button.hidden) continue;
      button.textContent = `Finish ${techDef(price.techId).name} · ${price.gold} ${currency}`;
      const blocked = ended
        ? `You have ended turn ${state.turn}`
        : researchPurchaseError(state, playerId, currency);
      button.disabled = blocked !== null;
      button.title =
        blocked ?? `${price.card}: pay ${price.gold} ${currency} for the ${price.science} science ${techDef(price.techId).name} still needs`;
    }
  }

  function renderPlanStrip(): void {
    renderBuyButton();
    const { state, playerId, rate, plan, ended } = passNow();
    const steps = queueTurns(state, playerId, rate);

    planStrip.replaceChildren();
    planStrip.hidden = !planIsQueue(plan);
    if (planStrip.hidden) return;

    planStrip.append(element('span', 'tech-plan-label', 'the plan'));
    const list = element('ol', 'tech-plan-list');
    for (const [index, step] of steps.entries()) {
      const def = techDef(step.techId);
      const chip = element('li', 'tech-plan-chip');
      chip.append(element('span', 'tech-plan-place', String(index + 1)));
      // A charter technology's seal, before its name (Scientific batch S10):
      // the one mark that says these beakers go to a path nobody else has.
      if (isCharterTech(step.techId)) {
        chip.classList.add('is-charter');
        chip.append(charterSealNode());
      }
      chip.append(element('span', 'tech-plan-name', def.name));
      // "~5t", in the node figures' own idiom — a tilde because it is an
      // estimate at the current rate, and an em dash for an empire making no
      // science at all, which has no schedule rather than a long one.
      chip.append(
        element('span', 'tech-plan-turns', step.turns === null ? '—' : `~${step.turns}t`),
      );

      const drop = element('button', 'tech-plan-drop', '✕');
      drop.type = 'button';
      const blocked = ended
        ? `You have ended turn ${state.turn}`
        : dequeueResearchError(state, playerId, step.techId);
      drop.disabled = blocked !== null;
      drop.title = blocked ?? dequeueTitle(plan, step.techId);
      drop.setAttribute('aria-label', drop.title);
      drop.addEventListener('click', () => {
        const command: Command = {
          type: 'dequeueResearch',
          playerId,
          techId: step.techId,
        };
        const result = send(command);
        if (!result.ok) {
          refuse(result.error);
          return;
        }
        render();
        // The chip that was pressed is gone and so, often, are the ones behind
        // it — a cascade can empty half the strip. The keyboard goes to whatever
        // now stands in its place, or to the row's end, or out of the strip
        // entirely once the plan is back to one node.
        const drops = planStrip.querySelectorAll<HTMLButtonElement>('.tech-plan-drop');
        (drops[Math.min(index, drops.length - 1)] ?? closeButton).focus();
        onChanged();
      });
      chip.append(drop);
      list.append(chip);
    }
    planStrip.append(list);
  }

  /**
   * **The suggestions along the foot**, beside the plan (the user's rulings of
   * 2026-11-26): each technology's name with its badge, and nothing else.
   *
   * A press **adds the technology to the plan and shows its card**: the same
   * command a shift-click sends (`chooseResearchCommand` with append), then the
   * chart travels to the node and the keyboard goes to it, which raises its
   * hover card. A technology already in the plan is only shown.
   *
   * Hidden when there is nothing to suggest. Called before the chart is laid
   * out, like the plan, because it shares the foot and takes height from the
   * stage.
   */
  function renderAdviceStrip(): void {
    if (adviceStrip === undefined) return;
    const suggestions = open ? suggestionsNow() : [];
    adviceStrip.replaceChildren();
    adviceStrip.hidden = suggestions.length === 0;
    if (adviceStrip.hidden) return;
    adviceStrip.append(element('span', 'tech-plan-label advice-strip-label', 'suggested'));
    const list = element('div', 'advice-strip-list');
    for (const suggestion of suggestions) {
      const chip = adviceChip(suggestion.kind, techDef(suggestion.tech).name, suggestion.reason);
      chip.addEventListener('click', () => {
        // Asked at the press, not at the render: the chip outlives its render
        // as a node card does.
        const id = suggestion.tech;
        const { state } = getGame();
        const playerId = localPlayerId();
        if (!hasEndedTurn(state, playerId) && researchError(state, playerId, id, 'append') === null) {
          const result = send(chooseResearchCommand(playerId, id, true));
          if (!result.ok) {
            refuse(result.error);
            return;
          }
          render();
          onChanged();
        }
        showNode(id);
      });
      list.append(chip);
    }
    adviceStrip.append(list);
  }

  /**
   * Travels to a node and shows its card: the keyboard goes to the node, and
   * focus is what raises the card, as a hover does. A node that cannot take
   * the keyboard (the one being researched is disabled) has its card raised
   * against its box instead.
   */
  function showNode(id: TechId): void {
    const card = cards.get(id);
    if (!card) return;
    centreOn(card);
    // The travel's scroll is announced on the next frame, and any scroll takes
    // a hover card down (`infoCard.ts`), so the card is raised after it.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!open || !card.isConnected) return;
        if (!card.disabled) {
          if (document.activeElement === card) card.blur();
          card.focus({ preventScroll: true });
          if (document.activeElement === card) return;
        }
        info.showAt(card.getBoundingClientRect(), () => techCard(id, card));
      }),
    );
  }

  /**
   * The whole sky, from nothing: twenty-seven cards, the age washes, the
   * connector SVG, and two full layout passes over all of it.
   *
   * **Called when the chart is opened and on nothing else.** It used to run on
   * every accepted command too, which is what made this screen slow: a click on
   * a star threw away every card and every connector and made them again — and
   * then the host's own refresh (`onChanged`) did it a second time. What a
   * command changes is a handful of classes and figures, and `refreshNodes` is
   * what writes those onto the cards that are already there.
   */
  function renderChart(): void {
    // A rebuild is not a journey: a fresh chart is measured from wherever the
    // stage was left, and one that snapped back to column zero would make the
    // player find their place again for nothing.
    const wasAt = { left: chart.scrollLeft, top: chart.scrollTop };

    // Before anything is measured. The strip is a flex sibling of the stage, so
    // it appearing or going takes real height off `chart.clientHeight` — and
    // `layoutField` below spends exactly that height on the chart.
    renderPlanStrip();
    renderAdviceStrip();

    // Every node is about to be replaced, so an open card would be left
    // pointing at a star that no longer exists. Same reason the city panel
    // does it — see `infoCard.ts`.
    info.hide();
    cards.clear();
    faces.clear();
    // Both indexes point at elements that are about to be thrown away, and
    // `reading` at a card that will not exist — cleared here rather than through
    // `readNode(null)`, which would spend three passes tidying the dead.
    connectors.length = 0;
    reading = null;
    ages.length = 0;
    const columns = techColumnCount();

    const built = element('div', 'tech-field');

    // ÆRA I/II/III, painted behind whichever columns their techs settled in.
    // Each age is two pieces: a region running the full height of the field,
    // which carries the watermark numeral and the hairline seam where the age
    // changes, and a label in the strip along the top. The age no longer says
    // where a tech goes — it says what to call the ground the tech ended up on.
    //
    // Both are **absolute** now, like everything else on this stage: with the
    // lane tracks gone there is no grid for a `1 / -1` span to be measured
    // against, so the band's left and width are arithmetic on the column pitch
    // and `layoutField` writes them whenever that pitch moves.
    for (const [index, band] of techAgeBands().entries()) {
      const region = element('div', 'tech-age');
      region.classList.toggle('is-seam', index > 0);
      region.setAttribute('aria-hidden', 'true');
      region.append(element('span', 'tech-age-numeral', AGE_NUMERALS[band.age]));
      built.append(region);

      const label = element('div', 'tech-age-label');
      // The number and the name must stick together when the chart scrolls.
      const caption = element('span', 'tech-age-caption');
      const era = element('span', 'tech-era', 'ÆRA ');
      era.append(element('span', 'era-number', AGE_NUMERALS[band.age]));
      caption.append(era);
      caption.append(element('span', 'tech-era-name', AGE_NAMES[band.age]));
      label.append(caption);
      built.append(label);

      ages.push({ band, region, label });
    }

    const drawn = document.createElementNS(SVG_NS, 'svg');
    drawn.setAttribute('class', 'tech-lines');
    drawn.setAttribute('aria-hidden', 'true');
    built.append(drawn);
    lines = drawn;

    for (const id of TECH_IDS) {
      const card = renderNode(id);
      // The column is written down where the keyboard can read it back
      // (`nearestChoosable`); it used to read `style.gridColumn`, which the
      // positioned stage no longer sets.
      card.dataset.column = String(techColumn(id));
      built.append(card);
    }

    // **The charter shelf** (Scientific batch S10), at the foot of the chart:
    // only the charter technologies this seat has drafted, and nothing at all
    // (no rule, no label, no tab) before the first one. Same columns and the
    // same age washes as the sky, because the washes run the field's whole
    // height and the shelf is part of the field.
    shelf = shelfTechs(passNow().player);
    shelfRule = null;
    shelfLabel = null;
    if (shelf.length > 0) {
      shelfRule = element('div', 'tech-shelf-rule');
      shelfRule.setAttribute('aria-hidden', 'true');
      built.append(shelfRule);
      shelfLabel = element('div', 'tech-shelf-label');
      const eyebrow = element('span', 'tech-shelf-eyebrow');
      eyebrow.append(charterSealNode(), document.createTextNode('Charters'));
      shelfLabel.append(eyebrow, element('span', 'tech-shelf-words', 'yours alone'));
      built.append(shelfLabel);
      for (const id of shelf) {
        const card = renderNode(id);
        card.dataset.column = String(techColumn(id));
        built.append(card);
      }
    }

    field = built;
    chart.replaceChildren(built);

    // Measured twice, and both are deliberate. Reading `offsetLeft` flushes
    // layout, so the first pass draws lines that are already correct for this
    // paint; the second catches the reflow when a web font finishes loading and
    // every card changes height under them. (A background tab never runs the
    // second, which is exactly right — and why the first is not an animation
    // frame: `requestAnimationFrame` does not fire in a hidden tab at all.)
    //
    // The columns are sized before the chart is packed, and the chart before
    // the lines are drawn, in both passes and in that order. Each step moves
    // what the next one measures: a wider column re-wraps every card's title and
    // therefore changes how tall the cards are, and the pack moves every card,
    // so a connector measured before either would be drawn to where the card
    // used to be.
    spaceColumns(built, columns);
    layoutField(built);
    drawLines(drawn);
    // **After** the field has been sized and not before. A fresh field is the
    // stage's own width until `layoutField` gives it the chart's, so a scroll
    // offset written first is clamped to zero and the player is put back at
    // column zero — which is precisely the journey this is here to save them.
    chart.scrollLeft = wasAt.left;
    chart.scrollTop = wasAt.top;
    requestAnimationFrame(() => {
      spaceColumns(built, columns);
      layoutField(built);
      drawLines(drawn);
    });
  }

  /**
   * The chart that is already on the screen, brought up to date in place.
   *
   * `renderChart`'s counterpart and the path every state change takes while the
   * sky is up. Nothing is created and nothing is thrown away: each card is
   * repainted (`paintNode`), and the connectors are re-lit off what is now held.
   *
   * The unlock lines are the one thing rebuilt rather than repainted, because
   * they are the one part of a card whose *shape* changes with the empire — a
   * building that has climbed a column, a unit whose escalation ladder has
   * moved. **They used to be the expensive half of this screen** and were
   * carried across renders behind a revision-keyed memo for that reason; the
   * delta that made them expensive is gone (the ruling of 2026-09-09, module
   * docblock) and so is the memo. Two price lookups a card is cheaper than the
   * bookkeeping that used to guard them.
   *
   * The lanes are re-spaced and the lines redrawn afterwards because a card's
   * *height* really can change here: the progress bar moves from the star that
   * was being researched to the one that now is. One pass rather than the two
   * with a frame between that a fresh chart needs — nothing is being waited on,
   * the cards are already laid out and only their contents moved.
   */
  function refreshNodes(): void {
    // An open card would be quoting the state before the command; it is taken
    // down rather than re-derived, exactly as a rebuild used to take it down.
    info.hide();
    for (const id of drawnIds()) {
      const face = faces.get(id);
      if (!face) continue;
      paintNode(id, face);
      const list = renderUnlocks(id);
      face.card.replaceChild(list, face.unlocks);
      face.unlocks = list;
    }
    if (field) layoutField(field);
    if (lines) drawLines(lines);
  }

  /**
   * Fit the columns to the window: `fitColumns` decides, this measures for it.
   *
   * The sideways half of `layoutField`, and it landed for the same kind of report
   * — the chart looked wrong on a big display (user, 2026-08-27) because the
   * column width was a constant in the stylesheet and eight of them stopped
   * short of a 2560px window by four hundred pixels, leaving the age washes
   * ending mid-screen with night to their right.
   *
   * `clientWidth` is the stage's *content* box, which is what the field has to
   * fit in, and the field's own horizontal padding is subtracted because that
   * padding is inside the field rather than beside it. The gutter is read off
   * the computed style rather than typed here, so the stylesheet stays the one
   * place a gutter is decided (`--tech-col-gap`) — the arithmetic only spends
   * what it is told.
   *
   * The slack goes to the *stylesheet* as a flag, not as a length: whether a
   * chart that has hit its cap is centred is a question about alignment, and
   * alignment is CSS's job. `is-roomy` is the whole of that hand-off.
   */
  function spaceColumns(built: HTMLElement, columns: number): void {
    const style = window.getComputedStyle(built);
    // `--tech-col-gap` and not the computed `column-gap`: the field stopped
    // being a grid when the lanes went, so there is no laid-out gap to read back
    // — the gutter is a length the stylesheet declares and this arithmetic
    // spends, which is where it always belonged.
    const gap = Number.parseFloat(style.getPropertyValue('--tech-col-gap')) || 0;
    const padding =
      (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0);
    const fit = fitColumns(chart.clientWidth - padding, columns, gap);
    built.style.setProperty('--tech-col-w', `${fit.width}px`);
    built.classList.toggle('is-roomy', fit.slack > 0);
  }

  /**
   * Pack the cards and fit the result to the window: `packChart` decides where
   * everything goes, this measures for it and writes the answer down.
   *
   * The DOM half of the compaction, and it is deliberately thin — every decision
   * in here is `techFit.ts`'s, because a layout a test cannot reach without a
   * browser is a layout nobody can review. What is left is the three things only
   * a laid-out document knows: **how tall each card measured**, **how much stage
   * there is**, and **where the answer gets written**.
   *
   * The order of the three steps is load-bearing, same as it was for the lanes:
   *
   *   · the cards are measured at the width `spaceColumns` has already chosen,
   *     because a title wraps differently in a 214px card than in a 300px one;
   *   · the chart is packed at the roomy gap first and re-packed closed-up only
   *     if that overran, which is the cheapest height there is — it costs air
   *     and nothing else;
   *   · and only then is `fitPacked` asked, which shrinks and then reports the
   *     overrun. The report is what leaves the stage scrollable.
   *
   * Reading `offsetHeight` flushes layout, so this is one forced reflow rather
   * than a frame's wait — the same bargain `drawLines` makes, and for the same
   * reason: the chart must be right on the paint the player is already looking
   * at.
   */
  function layoutField(built: HTMLElement): void {
    const style = window.getComputedStyle(built);
    const columnGap = Number.parseFloat(style.getPropertyValue('--tech-col-gap')) || 0;
    const columnWidth = Number.parseFloat(style.getPropertyValue('--tech-col-w')) || 0;
    const geometry = { columnWidth, columnGap };

    // Unscaled while it is measured: a card inside a scaled field still reports
    // its own untransformed `offsetHeight`, but the *stage* comparison below is
    // in real pixels, so the scale is taken off and worked out again from
    // scratch. Latching it would compound a shrink every time the window moved.
    built.style.transform = '';
    built.style.marginRight = '';
    built.style.marginBottom = '';

    const measured: PackCard[] = [];
    for (const id of TECH_IDS) {
      const card = cards.get(id);
      if (!card) continue;
      measured.push({
        id,
        column: techColumn(id),
        // **The authored row is the order and not the position.** `packChart`
        // stacks a column in ascending `row` and never reorders it; where the
        // card actually lands is the packer's, and the drawing's top-to-bottom
        // is the user's.
        order: techDef(id).row,
        height: card.offsetHeight,
      });
    }
    const edges: [string, string][] = [];
    for (const id of TECH_IDS) {
      for (const prereq of techDef(id).prereqs) edges.push([prereq, id]);
    }
    // **The shelf's cards** (Scientific batch S10), measured the same way and
    // packed as a second field, so the sky's own layout never moves for them.
    // A charter row's `row` is its lane on the shelf, the order it stacks in.
    const shelved: PackCard[] = [];
    for (const id of shelf) {
      const card = cards.get(id);
      if (!card) continue;
      shelved.push({ id, column: techColumn(id), order: techDef(id).row, height: card.offsetHeight });
    }

    // The strip of age labels stands above the cards rather than over them, so
    // it is measured and every card's top is offset past it. One label is as
    // tall as another — they are the same two spans — so the first is the strip.
    const strip = ages[0]?.label.offsetHeight ?? 0;

    // The sky and the shelf at one gap: the roomy one, and the closed-up one if
    // the two together overrun the stage. Air is spent before type, for the
    // shelf as for the sky.
    const packAt = (gap: number): { sky: PackedChart; shelved: PackedShelf | null } => ({
      sky: packChart(measured, edges, gap, geometry),
      shelved: shelved.length > 0 ? packShelf(shelved, gap) : null,
    });
    let packed = packAt(PACK_GAP_MAX);
    if (strip + stackFields(packed.sky.height, packed.shelved).height > chart.clientHeight) {
      packed = packAt(PACK_GAP_MIN);
    }
    layout = packed.sky;
    const fields = stackFields(packed.sky.height, packed.shelved);

    for (const id of TECH_IDS) {
      const card = cards.get(id);
      const top = packed.sky.tops.get(id);
      if (!card || top === undefined) continue;
      card.style.left = `${(techColumn(id) * (columnWidth + columnGap)).toFixed(2)}px`;
      card.style.top = `${(strip + top).toFixed(2)}px`;
    }
    for (const id of shelf) {
      const card = cards.get(id);
      const top = packed.shelved?.tops.get(id);
      if (!card || top === undefined) continue;
      card.style.left = `${(techColumn(id) * (columnWidth + columnGap)).toFixed(2)}px`;
      card.style.top = `${(strip + fields.shelfTop + top).toFixed(2)}px`;
    }

    // The chart is exactly as wide as its deepest chain, plus a hand's width of
    // night at the right-hand end so the last column is not flush against the
    // scroll extent — the trailing padding the field used to carry.
    const span = techColumnCount() * (columnWidth + columnGap) - columnGap;

    // The washes run the whole field and meet each other exactly halfway across
    // the gutter, which is what the old grid's negative margin bought and what
    // this arithmetic buys back. Clamped at the two ends, because half a gutter
    // outside the field is half a gutter of scroll extent nobody asked for.
    for (const { band, region, label } of ages) {
      const left = band.from * (columnWidth + columnGap);
      const width = (band.to - band.from) * (columnWidth + columnGap) + columnWidth;
      const from = Math.max(0, left - columnGap / 2);
      const to = Math.min(span, left + width + columnGap / 2);
      region.style.left = `${from.toFixed(2)}px`;
      region.style.width = `${(to - from).toFixed(2)}px`;
      label.style.left = `${left.toFixed(2)}px`;
      label.style.width = `${width.toFixed(2)}px`;
    }

    // The shelf's rule runs the chart's width, with its label just under it.
    if (shelfRule !== null && shelfLabel !== null) {
      shelfRule.style.top = `${(strip + fields.ruleTop).toFixed(2)}px`;
      shelfRule.style.width = `${span.toFixed(2)}px`;
      shelfLabel.style.top = `${(strip + fields.ruleTop + 6).toFixed(2)}px`;
    }

    const content = strip + fields.height;
    built.style.height = `${content.toFixed(2)}px`;
    built.style.width = `${(span + TRAILING_AIR).toFixed(2)}px`;

    // A transform does not shrink the box it is applied to, so the field would
    // keep reserving its full height inside the scroller and the chart would
    // sit in a pool of night it had just stopped using. The negative margins are
    // the layout box catching up with what is drawn.
    //
    // How far the chart may shrink (the user, 2026-11-26). Under 1600 px wide
    // it shrinks as far as CHART_SCALE_MIN, as it did before commit 10d51025,
    // so it fits a 1280 by 720 window. On a large window the shrink stops
    // where the chart's smallest text, read from the page, would go under the
    // text floor (ruled 2026-11-25); past that the chart scrolls.
    const large = window.matchMedia(`(min-width: ${LARGE_WINDOW_MIN_WIDTH}px)`).matches;
    const least = large ? leastChartScale(smallestTextPx(built)) : CHART_SCALE_MIN;
    const fit = fitPacked(chart.clientHeight, content, least);
    if (fit.scale < 1) {
      const width = built.offsetWidth;
      built.style.transform = `scale(${fit.scale.toFixed(4)})`;
      built.style.marginRight = `${(-(1 - fit.scale) * width).toFixed(2)}px`;
      built.style.marginBottom = `${(-(1 - fit.scale) * content).toFixed(2)}px`;
    }
    // The shelf may have moved into view or out of it.
    updateTab();
  }

  /**
   * One dotted connector per prerequisite, from the right edge of the earlier
   * node to the left edge of the later one.
   *
   * The curve is a cubic with horizontal handles, so it leaves and arrives flat
   * and a node level with its prerequisite gets a straight sight-line; the
   * handles are capped, so a connector that spans four columns bends near its
   * ends rather than sagging through the middle of the chart. Because
   * `techColumn` puts every prerequisite in a strictly earlier column, `x2` is
   * always to the right of `x1` and no connector ever doubles back.
   *
   * **The false-chain principle is now geometric**, and this is the second half
   * of it: a line that enters one card and leaves the other side reads as a
   * prerequisite nobody wrote, so `packChart` first tries to lay the intervening
   * card clear of the band and reports whatever would not go. Those connectors
   * are **bowed** — the two control points pushed to the side the card is not on
   * — so the sight-line goes *around* a card it cannot go between. It is a small
   * push and it only ever lands on the handful of connectors that need it, which
   * is why the rest of the sky stays a set of flat sight-lines.
   *
   * The SVG sits *behind* the cards, so a line disappears under the two nodes
   * it joins and reads as a sight-line between stars rather than as an arrow.
   */
  function drawLines(svg: SVGSVGElement): void {
    const origin = field;
    if (!origin) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    // The field's own box, not its scroll extent: this SVG is an absolute child
    // of the field and sizing it from the scroll extent would make it one of the
    // things being measured — each pass a few pixels larger than the last.
    const width = origin.offsetWidth;
    const height = origin.offsetHeight;
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

    const { state } = getGame();
    const player = state.players[localPlayerId()];
    // The index is rebuilt with the paths, never appended to: `drawLines` runs
    // twice per render (see `renderChart`), and an index that grew would light
    // each line twice and leak the first pass's dead nodes.
    connectors.length = 0;
    // The packer's own report, keyed for the lookup below: a connector in here
    // is one it could not clear a card out of, and the sign says which way round
    // the card is.
    const bows = new Map((layout?.bowed ?? []).map((edge) => [`${edge.from}>${edge.to}`, edge.bow]));
    // Every card's box is read before any path is added. Appending a path
    // changes the document, so a geometry read after it forces the browser to
    // lay the page out again; with reads and appends interleaved that was up
    // to one layout per connector. The paths go in together at the end.
    const boxes = new Map<TechId, { left: number; top: number; width: number; height: number }>();
    for (const [id, card] of cards) {
      boxes.set(id, {
        left: card.offsetLeft,
        top: card.offsetTop,
        width: card.offsetWidth,
        height: card.offsetHeight,
      });
    }
    const drawnPaths = document.createDocumentFragment();
    for (const id of drawnIds()) {
      const to = boxes.get(id);
      if (!to) continue;
      const x2 = to.left;
      const y2 = to.top + to.height / 2;
      for (const prereq of techDef(id).prereqs) {
        const from = boxes.get(prereq);
        if (!from) continue;
        const x1 = from.left + from.width;
        const y1 = from.top + from.height / 2;
        const reach = Math.max(24, Math.min(90, (x2 - x1) * 0.45));
        const bow = bows.get(`${prereq}>${id}`) ?? 0;
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute(
          'd',
          `M ${x1.toFixed(1)} ${y1.toFixed(1)} ` +
            `C ${(x1 + reach).toFixed(1)} ${(y1 + bow).toFixed(1)}, ` +
            `${(x2 - reach).toFixed(1)} ${(y2 + bow).toFixed(1)}, ` +
            `${x2.toFixed(1)} ${y2.toFixed(1)}`,
        );
        // A line out of ground the player has already covered is lit; the rest
        // is the faint chart under it. A line down to the charter shelf is its
        // own dotted sepia (Scientific batch S10), held or not: it is the one
        // path on the chart that is this seat's alone.
        const held = player?.techsResearched.includes(prereq) ?? false;
        path.setAttribute(
          'class',
          isCharterTech(id) ? 'tech-line is-charter' : held ? 'tech-line is-held' : 'tech-line',
        );
        drawnPaths.append(path);
        connectors.push({ path, from: prereq, to: id });
      }
    }
    svg.append(drawnPaths);
  }

  // --- travelling along it -------------------------------------------------

  /**
   * The node the chart should open on: what is being researched, or failing
   * that the leftmost thing that could be. A chart that opened on column zero
   * would open on ground the player covered an hour ago.
   */
  function anchorCard(): HTMLElement | null {
    const player = getGame().state.players[localPlayerId()];
    const current = player?.researching ?? null;
    if (current !== null) {
      const card = cards.get(current);
      if (card) return card;
    }
    let best: HTMLElement | null = null;
    let bestColumn = Number.POSITIVE_INFINITY;
    for (const id of drawnIds()) {
      const card = cards.get(id);
      if (!card || card.disabled) continue;
      if (techColumn(id) >= bestColumn) continue;
      best = card;
      bestColumn = techColumn(id);
    }
    return best;
  }

  /**
   * The choosable node nearest the anchor, which is where the keyboard starts.
   *
   * The anchor is often the current research, and the current research is not
   * itself choosable — so the cursor goes to the nearest node that *is*, rather
   * than to the first one in file order, which would be a focus ring parked
   * three columns off the left edge of what the player is looking at.
   */
  function nearestChoosable(anchor: HTMLElement | null): HTMLButtonElement | null {
    // Read off the card's own `data-column`, written where the grid's
    // `style.gridColumn` used to be: the positioned stage sets a `left`, and a
    // pixel offset is not a column.
    const wanted = Number(anchor?.dataset.column ?? 0);
    let best: HTMLButtonElement | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const id of drawnIds()) {
      const card = cards.get(id);
      if (!card || card.disabled) continue;
      const distance = Math.abs(techColumn(id) - wanted);
      if (distance >= bestDistance) continue;
      best = card;
      bestDistance = distance;
    }
    return best;
  }

  /**
   * Puts an element in the middle of the stage, at once and without a tween.
   *
   * Both axes, because the chart now has two: on a short window the current
   * research may be a lane below the fold, and a screen that opened having
   * travelled sideways to a node it left off the bottom would be worse than one
   * that had not travelled at all. Writing `scrollTop` on a chart that fits is
   * free — the browser clamps it to zero.
   */
  function centreOn(card: HTMLElement, smooth = false): void {
    const seen = card.getBoundingClientRect();
    const stage = chart.getBoundingClientRect();
    const left = chart.scrollLeft + seen.left - stage.left - (chart.clientWidth - seen.width) / 2;
    const top = chart.scrollTop + seen.top - stage.top - (chart.clientHeight - seen.height) / 2;
    // A glide only for the shelf's tab, which is a click the player watches
    // land; every other arrival jumps, as the chart has always opened.
    if (smooth && wantsMotion()) {
      chart.scrollTo({ left, top, behavior: 'smooth' });
    } else {
      chart.scrollLeft = left;
      chart.scrollTop = top;
    }
    updateTab();
  }

  /**
   * A ring around one node for a moment (Scientific batch S10): where the
   * charter toast and the shelf's tab land. A class the stylesheet animates a
   * few times and then lets rest; taken off and put back so a second arrival
   * rings again. Motion off, the stylesheet draws a still ring instead.
   */
  function ringNode(card: HTMLElement): void {
    card.classList.remove('is-ringed');
    void card.offsetWidth;
    card.classList.add('is-ringed');
    // Taken off after the stylesheet's three rings (or the still ring a reader
    // who asked for less motion sees), so a ring is a moment and not a mark.
    window.clearTimeout(ringTimer);
    ringTimer = window.setTimeout(() => card.classList.remove('is-ringed'), RING_MS);
  }

  // --- the charter shelf's tab ------------------------------------------------

  /**
   * **The tab that says the shelf is there** when no charter node is in view
   * (Scientific batch S10). The user's ruling of 2026-10-21 asked for "some
   * indicator that it's there for screens that aren't wide enough".
   *
   * One button for the chart's whole life, beside the stage rather than inside
   * it: the stage scrolls, and a tab that scrolled with the chart would leave
   * the view with the shelf it points at. It sits on the stage's foot, on the
   * side toward the nearest charter node, with the count and an arrow, and a
   * click travels there and rings the node, as the toast does. `shelfTab`
   * (`charterTech.ts`) decides; this measures and draws. Hidden whenever the
   * shelf is empty, a charter node is in view, or the chart is shut.
   */
  const tab = element('button', 'tech-shelf-tab');
  tab.type = 'button';
  tab.hidden = true;
  const tabCount = element('b', 'tech-shelf-tab-count');
  const tabArrow = element('span', 'tech-shelf-tab-arrow');
  tabArrow.setAttribute('aria-hidden', 'true');
  tab.append(charterSealNode(), document.createTextNode('Charters'), tabCount, tabArrow);
  chart.after(tab);
  options.signal?.addEventListener('abort', () => tab.remove(), { once: true });
  let tabTarget: TechId | null = null;

  function updateTab(): void {
    if (!open || shelf.length === 0) {
      tab.hidden = true;
      tabTarget = null;
      return;
    }
    const stage = chart.getBoundingClientRect();
    const nodes: { id: TechId; box: { left: number; top: number; width: number; height: number } }[] = [];
    for (const id of shelf) {
      const card = cards.get(id);
      if (!card) continue;
      const box = card.getBoundingClientRect();
      nodes.push({
        id,
        box: { left: box.left - stage.left, top: box.top - stage.top, width: box.width, height: box.height },
      });
    }
    const reading = shelfTab({ left: 0, top: 0, width: chart.clientWidth, height: chart.clientHeight }, nodes);
    if (reading === null) {
      tab.hidden = true;
      tabTarget = null;
      return;
    }
    tabTarget = reading.target;
    tab.dataset.side = reading.side;
    tabCount.textContent = String(reading.count);
    tabArrow.textContent = reading.arrow;
    tab.setAttribute('aria-label', shelfTabLabel(reading));
    tab.title = shelfTabLabel(reading);
    tab.hidden = false;
    // On the stage's foot, in the sheet's frame (`.tech-sheet` is positioned).
    const width = tab.offsetWidth;
    const top = chart.offsetTop + chart.clientHeight - tab.offsetHeight - 12;
    const left =
      reading.side === 'left'
        ? chart.offsetLeft + 10
        : reading.side === 'right'
          ? chart.offsetLeft + chart.clientWidth - width - 10
          : chart.offsetLeft + (chart.clientWidth - width) / 2;
    tab.style.top = `${top.toFixed(1)}px`;
    tab.style.left = `${left.toFixed(1)}px`;
  }

  tab.addEventListener('click', () => {
    const card = tabTarget === null ? undefined : cards.get(tabTarget);
    if (!card) return;
    centreOn(card, true);
    ringNode(card);
  }, { signal: options.signal });
  // The stage's own scroll, so the tab goes the moment a charter node comes
  // into view and comes back when the last one leaves. An element listener,
  // which dies with the stage, so nothing has to unbind it.
  chart.addEventListener('scroll', () => updateTab(), { passive: true, signal: options.signal });

  /** One column-ish, for the sideways arrow keys and for a wheel notch. */
  const NUDGE = 260;
  /** One lane-ish, for the vertical pair. Shorter, because a lane is shorter. */
  const NUDGE_DOWN = 150;

  function nudge(by: number): void {
    chart.scrollLeft += by;
  }

  /**
   * Drag to pan, as one would push a paper chart across a table.
   *
   * The click that ends a drag is swallowed: a player who dragged the chart by
   * grabbing a node did not ask to research it. The threshold is what separates
   * the two gestures, and pointer capture only starts once it is crossed, so a
   * plain click on a card still reaches the card.
   */
  let panFrom: { id: number; x: number; y: number; left: number; top: number } | null = null;
  let panned = false;
  let swallowClick = false;

  chart.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    swallowClick = false;
    panned = false;
    panFrom = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: chart.scrollLeft,
      top: chart.scrollTop,
    };
  }, { signal: options.signal });

  chart.addEventListener('pointermove', (event) => {
    if (!panFrom || event.pointerId !== panFrom.id) return;
    const dx = event.clientX - panFrom.x;
    const dy = event.clientY - panFrom.y;
    if (!panned) {
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
      panned = true;
      // Capture keeps a drag that wanders off the stage — or off the window —
      // attached to it. A pointer that has already gone (a synthetic event, a
      // device unplugged mid-drag) refuses to be captured, and that is not a
      // reason to stop panning.
      try {
        chart.setPointerCapture(event.pointerId);
      } catch {
        /* the drag simply loses the pointer if it leaves the stage */
      }
      chart.classList.add('is-panning');
    }
    chart.scrollLeft = panFrom.left - dx;
    chart.scrollTop = panFrom.top - dy;
  }, { signal: options.signal });

  function endPan(event: PointerEvent): void {
    if (!panFrom || event.pointerId !== panFrom.id) return;
    if (panned) {
      if (chart.hasPointerCapture(event.pointerId)) chart.releasePointerCapture(event.pointerId);
      chart.classList.remove('is-panning');
      swallowClick = true;
    }
    panFrom = null;
    panned = false;
  }

  chart.addEventListener('pointerup', endPan, { signal: options.signal });
  chart.addEventListener('pointercancel', endPan, { signal: options.signal });

  chart.addEventListener(
    'click',
    (event) => {
      if (!swallowClick) return;
      swallowClick = false;
      event.stopPropagation();
      event.preventDefault();
    },
    { capture: true, signal: options.signal },
  );

  /**
   * The wheel goes down while there is down to go, and sideways otherwise.
   *
   * It used to go sideways unconditionally, on the grounds that sideways was
   * the only way this chart went — true of the chart, and a trap for the
   * window: a sky taller than the stage had a bottom lane no gesture could
   * reach, because the one gesture that would have reached it had been taken.
   * So the stage is asked rather than assumed, and the answer is nearly always
   * "sideways" anyway, `layoutField` having spent the height first.
   *
   * A trackpad's horizontal gesture (and the shift-wheel most browsers turn into
   * one) arrives as `deltaX` and is left to the browser; shift is honoured here
   * too for the browsers that do not, and means "across, whatever the stage
   * says". Zoom gestures — ctrl or meta held — are never ours to take.
   */
  chart.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.metaKey) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const down = !event.shiftKey && chart.scrollHeight > chart.clientHeight;
      if (!down && chart.scrollWidth <= chart.clientWidth) return;
      // A page-mode notch is a page of whichever axis is about to move.
      const page = down ? chart.clientHeight : chart.clientWidth;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? page : 1;
      event.preventDefault();
      if (down) chart.scrollTop += event.deltaY * unit;
      else chart.scrollLeft += event.deltaY * unit;
    },
    { passive: false, signal: options.signal },
  );

  // --- the empire drawer's research section ---------------------------------

  /**
   * The drawer's research section: what this seat is learning, how far along
   * it is, and the way into this screen. It was the HUD's research card until
   * batch UX3, and it kept the card's ids.
   *
   * Three states, and each is a different sentence rather than a blank field:
   *
   *   · **Learning something.** The name with the technology's glyph before
   *     it, the bar at the real fraction (its `--progress`), "230/250 🔬" and
   *     "3t".
   *   · **Nothing chosen, and there is still something to choose.** The
   *     prompt, an empty bar, a dim ✧, and a slow gilt pulse on the section
   *     (`.is-prompting`). The nag is a pulse rather than a modal: research is
   *     a decision the player should make, and a screen that demanded it before
   *     the game would continue would be a screen that interrupted the game to
   *     ask. (This is the same condition End Turn's "Choose research" blocker
   *     is derived from — see `firstBlocker` in `turnBlockers.ts`. Both read
   *     `researching` and `availableTechs`, so neither can nag while the other
   *     says all is well.)
   *   · **The tree is finished.** The bar full in gilt (`.is-done`), a lit ✦,
   *     and the name says so, quietly, and stops asking. The section still
   *     opens the chart, because a finished tree is still worth reading.
   *
   * Always the local seat: this is what *you* are researching, and in a hot-seat
   * session the section follows the chair the same way every other HUD surface
   * does — `localPlayerId()` is asked afresh on every render.
   */
  function renderStatus(): void {
    const { state, playerId, player, rate } = passNow();
    if (!player) return;

    const current = player.researching;

    if (current === null) {
      const remaining = availableTechs(state, playerId).length;
      const prompting = remaining > 0;
      statusCard.classList.toggle('is-prompting', prompting);
      statusCard.classList.toggle('is-done', !prompting);
      statusName.textContent = prompting ? 'Choose research…' : 'Philosophy complete';
      // An empty bar while prompting, which has no fraction to show, and a
      // full one for a finished tree, which `.is-done` draws in gilt.
      statusDial?.style.setProperty('--progress', prompting ? '0%' : '100%');
      // A dim stand-in star while nothing is chosen, and a lit one once the
      // tree is finished: the tech's own glyph belongs to neither state, there
      // being no current tech to draw it for.
      if (statusGlyph) {
        statusGlyph.textContent = prompting ? '✧' : '✦';
        statusGlyph.classList.toggle('is-dim', prompting);
      }
      // Neither state has a turn count: prompting has no denominator to count
      // down, and a finished tree has nothing left to finish.
      if (statusBoss) statusBoss.textContent = '';
      // With no aim there is no denominator, so the figures line says what the
      // pool *is* — banking is real (see the model in `src/sim/tech.ts`), and a
      // player who has forgotten to choose should see the beakers piling up.
      setYieldText(
        statusFigures,
        prompting
          ? `${Math.floor(player.sciencePool)} ${BEAKER} banked · ${signedYield(rate)}/t`
          : `${skyKnown(player)}/${TECH_IDS.length} ✦`,
      );
      statusCard.title = prompting
        ? 'Choose what to research (T)'
        : 'Every technology is researched — the star chart is T';
      statusCard.setAttribute(
        'aria-label',
        prompting
          ? `Research: nothing chosen, ${Math.floor(player.sciencePool)} beakers banked. Opens the star chart.`
          : 'Research: every technology is researched. Opens the star chart.',
      );
      return;
    }

    statusCard.classList.remove('is-prompting', 'is-done');
    const def = techDef(current);
    const progress = researchProgress(player.sciencePool, techCostFor(state, player, current), rate);
    statusName.textContent = def.name;
    // A charter technology's seal after its name (Scientific batch S10), as on
    // its node and its chip in the plan.
    if (isCharterTech(current)) statusName.append(charterSealNode());
    statusDial?.style.setProperty('--progress', `${(progress.fraction * 100).toFixed(1)}%`);
    // Through the printer, like every other glyph on this screen: a tech whose
    // own glyph *is* one of the six yield marks — Agriculture, Bronze Working,
    // Drama, Currency — wears the drawn one here as it does on its node, rather
    // than the emoji on one surface and the drawing on the other.
    if (statusGlyph) {
      setYieldText(statusGlyph, def.glyph);
      statusGlyph.classList.remove('is-dim');
    }
    if (statusBoss) statusBoss.textContent = progress.turns === null ? '' : `${progress.turns}t`;
    // The figures drop the turn count `progress.figures` carries: the turns
    // are their own element (`statusBoss`), so the two would repeat a fact.
    setYieldText(statusFigures, `${progress.banked}/${progress.cost} ${BEAKER}`);
    statusCard.title =
      `${def.name}: ${progress.banked} / ${progress.cost} beakers ` +
      `(${signedYield(rate)} per turn) — the star chart is T`;
    statusCard.setAttribute(
      'aria-label',
      `Research: ${def.name}, ${progress.banked} of ${progress.cost} beakers, ` +
        `${progress.turns === null ? 'no science being made' : `${progress.turns} turns left`}. ` +
        'Opens the star chart.',
    );
  }

  /**
   * How many technologies of the sky this seat knows: the first figure of the
   * finished tree's "50/50 ✦". A charter technology is left out of both
   * figures, because the total is the sky's (`TECH_IDS`) and a charter
   * technology is not on it (the S0 note in the build triage).
   */
  function skyKnown(player: Player): number {
    return player.techsResearched.filter((id) => !isCharterTech(id)).length;
  }

  /**
   * The lead's figure in the chart's head (feature B, batch S3): "lead 4", with
   * the technologies in its title. Built once and hidden while `chartLead`
   * answers `null`, which it does while the seat has met no rival.
   */
  const leadFigure = element('span', 'tech-lead');
  leadFigure.hidden = true;
  closeButton.before(leadFigure);

  function paintLead(): void {
    const figure = leadFigureOf(passNow().lead);
    leadFigure.hidden = figure === null;
    if (figure === null) return;
    leadFigure.replaceChildren(element('small', undefined, 'lead'), element('b', undefined, String(figure.count)));
    leadFigure.title = figure.title;
    leadFigure.setAttribute('aria-label', `Lead ${figure.count}. ${figure.title}`);
  }

  /** What the last render drew for. See `render`. */
  let drawn: {
    state: GameState;
    revision: number;
    seat: number;
    open: boolean;
    field: HTMLElement | null;
    advice: string;
  } | null = null;

  /**
   * The one entry point, and the one place a render begins.
   *
   * `beginPass` first, because everything below it — the HUD's card, the strip,
   * the twenty-seven stars — quotes the same science rate and must not each go
   * and sum the empire for it. Then the chart, if it is up: **built** the first
   * time, **repainted** every time after that. `field` is the whole of that
   * test, and `setOpen(false)` is what clears it, so a chart is rebuilt exactly
   * once per visit and no click ever lays one out again.
   */
  function render(): void {
    // Nothing the screen prints has changed since the last render: skip it. A
    // click on a star used to repaint the whole chart twice, once here and once
    // more from the host's refresh (`onChanged` → `updatePanel`), and the
    // host's refresh also runs after every selection and command while the
    // chart is closed. Everything below reads the state for one seat, so the
    // state object, its revision and the seat decide it, plus whether the chart
    // is up and which chart is built (`field` is cleared on close, so a reopen
    // always builds).
    const { state } = getGame();
    const seat = localPlayerId();
    const advice = adviceStamp?.() ?? '';
    if (drawn !== null && drawn.state === state && drawn.revision === state.revision &&
        drawn.seat === seat && drawn.open === open && drawn.field === field && (!open || field !== null) &&
        drawn.advice === advice) {
      return;
    }
    beginPass();
    renderStatus();
    if (!open) {
      drawn = { state, revision: state.revision, seat, open, field, advice };
      return;
    }
    paintLead();
    // A charter drafted while the chart is up joins the shelf, and the shelf is
    // part of the chart's layout, so the chart is built again (batch S10).
    if (field !== null && !sameShelf(shelfTechs(passNow().player), shelf)) field = null;
    if (field === null) {
      renderChart();
      drawn = { state, revision: state.revision, seat, open, field, advice };
      return;
    }
    drawn = { state, revision: state.revision, seat, open, field, advice };
    // Before anything is measured — the strip is a flex sibling of the stage, so
    // it appearing or going takes real height off `chart.clientHeight`, which is
    // the height `refreshNodes` then spends on the lanes.
    renderPlanStrip();
    renderAdviceStrip();
    refreshNodes();
  }

  /** Do two shelves hold the same charter technologies, in the same order? */
  function sameShelf(a: readonly TechId[], b: readonly TechId[]): boolean {
    return a.length === b.length && a.every((id, index) => id === b[index]);
  }

  // --- opening and closing -------------------------------------------------

  function setOpen(next: boolean): void {
    if (open === next) return;
    open = next;
    overlay.hidden = !next;
    // The chart is not on the shell, but it counts as a sheet for the pause
    // on the endless animations behind it (`modalShell.ts`).
    noteSheetShown(overlay, next);
    statusCard.setAttribute('aria-expanded', String(next));

    if (next) {
      onOpen?.();
      const active = document.activeElement as HTMLElement | null;
      restoreTo = active && active !== document.body ? active : statusCard;
      // A fresh opening starts at the front of the player's own work rather
      // than wherever the last visit was left, so the chart always opens on
      // the decision that is actually in front of them.
      chart.scrollLeft = 0;
      chart.scrollTop = 0;
      // `field` was cleared on the way out, so this is the visit's one build.
      render();
      // The current research if there is one, otherwise the first node the
      // player could actually choose: a screen that opens with the cursor on
      // "close" is a screen that opens with nothing to read. The stage travels
      // to the same node, so what has the keyboard is also what is on screen.
      const anchor = anchorCard();
      if (anchor) centreOn(anchor);
      (nearestChoosable(anchor) ?? closeButton).focus({ preventScroll: true });
      return;
    }
    // A card raised over the chart lives on `document.body`, not inside the
    // overlay, so hiding the overlay would not take it with it. The focus mode
    // is put back for the same reason a pointer leaving a card puts it back:
    // a hidden chart keeping one node lit would reopen mid-sentence.
    // `onOpen`'s twin, and it is one line here rather than one at each door
    // precisely because there are five of them — the ×, Escape, a click on the
    // ink around the chart, the `close()` verb and the toggle. `setOpen` is
    // where they all arrive, so it is where the chart says it has folded away.
    onClose?.();
    info.hide();
    readNode(null);
    tab.hidden = true;
    restoreTo?.focus();
    restoreTo = null;
    // The next visit builds a fresh sky rather than repainting this one: the
    // window may have been resized, the seat may have changed hands, and a chart
    // is laid out from the stage it is going into. `field` is the mark that says
    // there is nothing to repaint — see `render`.
    field = null;
    render();
  }

  closeButton.addEventListener('click', () => setOpen(false), { signal: options.signal });
  statusCard.addEventListener('click', () => setOpen(!open), { signal: options.signal });

  // Escape belongs to whatever is in front, and while this is up that is this.
  // `main.ts` reports the overlay as blocking, so `controls.ts` never sees the
  // key — two listeners racing for one Escape is how a key starts doing two
  // things at once.
  overlay.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target?.tagName === 'INPUT' || target?.isContentEditable) return;
    if (event.key === 't' || event.key === 'T') {
      // Like the Escape branch: stop here, or the window listener in
      // controls.ts sees the same press with the overlay now closed and
      // immediately reopens the chart it just shut.
      event.stopPropagation();
      setOpen(false);
      return;
    }
    // The arrow keys drive the stage in whichever direction it can travel. Tab
    // still walks the nodes; these are for reading, not for choosing.
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      nudge(event.key === 'ArrowLeft' ? -NUDGE : NUDGE);
      return;
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      // Only claimed when there is somewhere to go: on a chart that fits, up
      // and down belong to whatever the browser would have done with them.
      if (chart.scrollHeight <= chart.clientHeight) return;
      event.preventDefault();
      event.stopPropagation();
      chart.scrollTop += event.key === 'ArrowUp' ? -NUDGE_DOWN : NUDGE_DOWN;
    }
  }, { signal: options.signal });

  /**
   * Escape, from **any** focus state — not only from inside the chart.
   *
   * The listener above is the one that runs while the keyboard is in the
   * overlay, which is where `setOpen` puts it and where it usually stays. It
   * does not always: a re-render replaces the node that held focus, the card
   * raised over the sky lives on `document.body` rather than inside the overlay
   * (see `setOpen`'s note), and a click on the ink around the chart lands on the
   * body too. In every one of those states the key reached *nothing at all* —
   * `main.ts` reports this screen as blocking, so `controls.ts` returns before
   * its own Escape branch, and the overlay is not on the path of a press that
   * started outside it. The user found it (playtest, 2026-08-27): "'escape' key
   * should work to exit the tech screen".
   *
   * **Not capturing**, which is what keeps one key doing one thing: a press
   * inside the overlay is handled there and stopped there, so this never sees
   * it. Two closers, and whichever is nearer the press is the one that runs.
   */
  const onWindowKeyDown = (event: KeyboardEvent): void => {
    if (!open || event.key !== 'Escape') return;
    event.stopPropagation();
    setOpen(false);
  };
  window.addEventListener('keydown', onWindowKeyDown);

  // Clicking the ink around the chart closes it, like the popovers do.
  overlay.addEventListener('pointerdown', (event) => {
    if (event.target === overlay) setOpen(false);
  }, { signal: options.signal });

  // A resize changes the height the chart was packed for as readily as the
  // width the lines were measured in, so both are redone, in the same order
  // renderChart does them.
  const onWindowResize = (): void => {
    if (!open || !field || !lines) return;
    spaceColumns(field, techColumnCount());
    layoutField(field);
    drawLines(lines);
  };
  window.addEventListener('resize', onWindowResize);

  render();

  return {
    get isOpen() {
      return open;
    },
    open: () => setOpen(true),
    close: () => setOpen(false),
    /**
     * Unbinds the window listeners. The chart is built once per game (`boot`),
     * over the same DOM every time — and a stale instance's `open` flag is
     * exactly how the chart froze (Entry LVII): the leaked keydown closure
     * answered `!open` for a chart the *new* instance had drawn, the overlay's
     * own handler stopped the press, and every door no-opped until an open-door
     * resynced the flag. `main.ts` sweeps these on the way to the landing and
     * again at the top of `boot`, so a load that skips the landing is covered.
     */
    dispose(): void {
      window.removeEventListener('keydown', onWindowKeyDown);
      window.removeEventListener('resize', onWindowResize);
    },
    toggle: () => setOpen(!open),
    render,
    openAt(tech: TechId): void {
      setOpen(true);
      if (!open) return;
      // Brought up to date first: the toast that leads here follows the draft
      // that put this node on the shelf.
      render();
      const card = cards.get(tech);
      if (!card) return;
      centreOn(card);
      ringNode(card);
    },
  };
}

/**
 * The Ledger: where this turn's yield comes from, one yield at a time.
 *
 * The simple Ledger, design 2 of `~/code/webciv-review/ledger-census/ledger-simple.html`,
 * chosen by the user on 2026-11-27 (`docs/flags.md`, the lines on the simple
 * Ledger): "design 2, please note my decoration comment though". The user had
 * rejected three richer designs for "doing too much".
 *
 * What it shows
 * -------------
 *   · six plain tabs, one for each yield;
 *   · under them, one list: the twelve source headings, each with one large figure
 *     for the chosen yield. A heading that pays nothing keeps its place, dimmed
 *     and with no figure, so a heading does not move when the tab changes;
 *   · for gold, "Comes in", then the three costs (building, unit and road
 *     upkeep), then "Each turn". For the other five, "Each turn" only.
 *
 * Nothing else: no towns, no doors, no notes, no graphs. The graphs left the
 * Ledger on the user's ruling of 2026-11-27 ("move the graphs to an endgame
 * option to view"); the end-of-game chronicle holds them.
 *
 * The ground (the user's comment on design 2)
 * -------------------------------------------
 * "The white panel is jarring, could we make it grey background, and decorate
 * it like a full screen, you can use the research screen as inspiration." So
 * the list sits on the dark ground the full-page screens share, with the
 * research screen's head, its gilt rules and its faint large device behind the
 * content (the open yield's mark where the star chart sets an age numeral).
 * The styles are `ledgerScreen.css`.
 *
 * Every figure is the simulation's (rule 5)
 * -----------------------------------------
 * The headings and costs are `explainLedgerSheet` (`src/sim/ledgerFold.ts`):
 * the eight Ledger classes read one level finer, from the same lines, so the
 * fifteen lines add up to the top bar's figure. "Comes in" is
 * `foldLedgerIncome` and "Each turn" is `foldLedgerSheet`. This file computes
 * no yield. It only rounds the printed column so it adds up to the printed
 * total (`wholeParts`).
 *
 * The top bar's yield cards print the same rows (`ledgerViewOf`), with no
 * headline figure, and a press on a yield opens this screen on that yield.
 */

import './ledgerScreen.css';
import {
  type LedgerClass,
  LEDGER_CLASSES,
  classifyCard,
} from '../sim/ledgerClass';
import {
  type LedgerBag,
  type LedgerSheetKey,
  type LedgerSheetLine,
  type LedgerVoice,
  type PercentWeight,
  EMPIRE_GOLD_CLASS,
  classifyEmpireGold,
  classifyEmpireLine,
  classifyPercent,
  emptyLedgerBag,
  explainLedger,
  explainLedgerSheet,
  flatsByClass,
  foldLedgerBag,
  foldLedgerIncome,
  foldLedgerSheet,
  ledgerBagOfCity,
  percentWeights,
  shareGain,
  shareOut,
} from '../sim/ledgerFold';
import { roundYield } from '../sim/yieldFormat';
import { eraNumeral, highestAge } from '../sim/techData';
import { seatName } from '../sim/leaderData';
import { type GameState, playerById } from '../sim/state';
import { type YieldKey, YIELD_GLYPH, YIELD_NAME } from './figures';
import { yieldMarkNode } from './yieldMark';
import { type StampFigure, type StampReading, stampFigures, stampText } from './cardStamp';
import { element } from './dom';
import { createModalShell } from './modalShell';

/** The six yields, in the order every other surface in this interface prints them. */
export const LEDGER_VOICES: readonly YieldKey[] = ['food', 'production', 'gold', 'science', 'culture', 'faith'];

/**
 * The class vocabulary and the fold live in the simulation (`ledgerClass.ts`,
 * `ledgerFold.ts`). Re-exported here under the names this sheet has always
 * published, so the tests and the Statecraft ceremony that read them here keep
 * their address.
 */
export { type LedgerClass, LEDGER_CLASSES, classifyCard };
export {
  type LedgerBag,
  type LedgerVoice,
  type PercentWeight,
  EMPIRE_GOLD_CLASS,
  classifyEmpireGold,
  classifyEmpireLine,
  classifyPercent,
  emptyLedgerBag,
  explainLedger,
  flatsByClass,
  foldLedgerBag,
  ledgerBagOfCity,
  percentWeights,
  shareGain,
  shareOut,
};

// --- the deck's own figure (the Statecraft ceremony) ------------------------

/**
 * What both surfaces call the deck's own figure. The user's words for the
 * ceremony ("your cards: +31⚒ +18🔬 +40🎵"), and plain (hard rule 7).
 */
export const DECK_LABEL = 'your cards';

/**
 * **What this empire's cards pay it this turn**, one figure per voice: the
 * deck's class of `explainLedger`, as a stamp.
 *
 * The banked figure, not a sum of the cards' marginal stamps: a marginal reading
 * (`explainCardImpact`) is "what the empire would lose without me", and those do
 * not add up to a total once anything multiplies. The deck class is a sum by
 * construction, made of `readEmpire`'s own summands.
 */
export function foldDeck(state: GameState, playerId: number): StampReading {
  const bag = {} as Record<YieldKey, number>;
  for (const voice of explainLedger(state, playerId)) bag[voice.key] = voice.byClass.deck;
  return stampOfVoices(bag);
}

/**
 * Six voices as a stamp: the nonzero ones, in the voices' own order, in the
 * shape the one printer (`landCardStamp` / `playCardStamp`) takes. The council's
 * live lines (`orderLive.ts`) print through it too.
 */
export function stampOfVoices(bag: Readonly<Record<YieldKey, number>>): StampReading {
  const figures: StampFigure[] = [];
  for (const key of LEDGER_VOICES) {
    const amount = bag[key] ?? 0;
    if (amount === 0) continue;
    figures.push({ glyph: YIELD_GLYPH[key], amount });
  }
  return { figures, occasionFigures: [], knockOn: [] };
}

/** The aggregate as one line. A deck that pays nothing says so in words. */
export function deckCaption(reading: StampReading): string {
  const figures = stampFigures(reading);
  if (figures.length === 0) return `${DECK_LABEL}: nothing yet`;
  return `${DECK_LABEL}: ${stampText(figures)}`;
}

// --- the rows -----------------------------------------------------------------

/**
 * What each line of the Ledger is called. Plain words (hard rule 7), the
 * mock-up's own: the user approved design 2 with these names on it. The last
 * three replaced the mock-up's "Technologies" on the user's rulings of
 * 2026-11-27 ("happiness yes", then "the ledger: two rows"): each meter's
 * tiers, deficit and bonuses on yields have a row, and the rest is "Other".
 */
export const LEDGER_LINE_NAME: Record<LedgerSheetKey, string> = {
  land: 'The land',
  resources: 'Resources',
  buildings: 'Buildings',
  wonders: 'Wonders',
  government: 'Government',
  orders: 'Orders',
  religion: 'Religion',
  people: 'Great people',
  trade: 'Trade',
  happiness: 'Happiness',
  authority: 'Authority',
  other: 'Other',
  buildingUpkeep: 'Building upkeep',
  unitUpkeep: 'Unit upkeep',
  roadUpkeep: 'Road upkeep',
};

/** The two totals: what came in before the costs, and what is left each turn. */
export const LEDGER_TOTAL_NAME = { income: 'Comes in', net: 'Each turn' } as const;

/**
 * The yield the three costs are charged in. Upkeep is gold only
 * (`explainEmpireGold`), so only the gold tab prints the costs and the "Comes
 * in" line above them.
 */
export const UPKEEP_VOICE: YieldKey = 'gold';

/** What the top bar's yield card says under its rows. */
export const LEDGER_CARD_HINT = 'Press to open the Ledger';

/**
 * **Whole figures for a list of exact parts, adding up to `whole`.**
 *
 * The parts are exact (batch X keeps every yield as the fraction it is), so
 * each one rounded alone can leave a column one or two away from its printed
 * total. A player who adds the column must get the total. Each part is rounded,
 * and then the parts whose rounding moved them furthest the other way take the
 * difference, one unit at a time. A part that is exactly nothing never takes
 * one, so a heading that pays nothing stays blank.
 */
export function wholeParts(parts: readonly number[], whole: number): number[] {
  const shown = parts.map((part) => roundYield(part));
  let short = whole - shown.reduce((sum, part) => sum + part, 0);
  for (let guard = parts.length * 4; short !== 0 && guard > 0; guard -= 1) {
    const step = Math.sign(short);
    let best = -1;
    let bestGap = -Infinity;
    parts.forEach((part, at) => {
      if (part === 0) return;
      const gap = (part - shown[at]!) * step;
      if (gap > bestGap) {
        bestGap = gap;
        best = at;
      }
    });
    if (best < 0) break;
    shown[best] = shown[best]! + step;
    short -= step;
  }
  return shown;
}

/** One printed row: which line, its words, and its whole figure (nought prints blank). */
export interface LedgerRow {
  key: LedgerSheetKey;
  name: string;
  amount: number;
}

/** One yield's tab, as data: the twelve headings, the costs (gold only), and the two totals. */
export interface LedgerView {
  voice: YieldKey;
  headings: LedgerRow[];
  /** The three costs, on the gold tab; empty on the other five. */
  costs: LedgerRow[];
  /** `foldLedgerIncome`, rounded. */
  income: number;
  /** `foldLedgerSheet`, rounded: the top bar's figure. */
  net: number;
}

/**
 * **One yield's rows, from the simulation's fifteen lines.** Pure, so the
 * screen, the top bar's card and the tests read one function.
 *
 * The totals are the simulation's two folds. The headings are rounded to add
 * up to "Comes in", and the costs to the difference between "Each turn" and
 * "Comes in", so every printed column adds up.
 */
export function ledgerViewOf(lines: readonly LedgerSheetLine[], voice: YieldKey): LedgerView {
  const headings = lines.filter((line) => !line.cost);
  const costs = lines.filter((line) => line.cost);
  const income = roundYield(foldLedgerIncome(lines)[voice]);
  const net = roundYield(foldLedgerSheet(lines)[voice]);
  const headingFigures = wholeParts(headings.map((line) => line.paid[voice]), income);
  const costFigures = wholeParts(costs.map((line) => line.paid[voice]), net - income);
  const row = (line: LedgerSheetLine, amount: number): LedgerRow => ({
    key: line.line,
    name: LEDGER_LINE_NAME[line.line],
    amount,
  });
  return {
    voice,
    headings: headings.map((line, at) => row(line, headingFigures[at]!)),
    costs: voice === UPKEEP_VOICE ? costs.map((line, at) => row(line, costFigures[at]!)) : [],
    income,
    net,
  };
}

/** One yield's rows for a seat, read now. */
export function ledgerView(state: GameState, playerId: number, voice: YieldKey): LedgerView {
  return ledgerViewOf(explainLedgerSheet(state, playerId), voice);
}

/**
 * A Ledger figure: whole, every digit, thousands parted by commas, and a true
 * minus sign. Never abbreviated: this is the screen a player comes to count on,
 * and "1.5k" is a figure they cannot add up.
 */
export function ledgerFigure(value: number): string {
  const rounded = roundYield(value);
  const body = Math.abs(rounded).toLocaleString('en-US');
  return rounded < 0 ? `−${body}` : body;
}

/** The same figure with its sign always shown: "+92", "−4". For "Each turn". */
export function signedLedgerFigure(value: number): string {
  const rounded = roundYield(value);
  if (rounded > 0) return `+${ledgerFigure(rounded)}`;
  return ledgerFigure(rounded);
}

/** "Food", for a tab: the yield's name as a heading starts it. */
function voiceTitle(key: YieldKey): string {
  const name = YIELD_NAME[key];
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

/** The line under the title: the seat, its age as a numeral, and the turn. */
export function ledgerSubtitle(state: GameState, playerId: number): string {
  const player = playerById(state, playerId);
  const age = player ? highestAge(player.techsResearched) : 1;
  return `${seatName(state, playerId)} · Æra ${eraNumeral(age)} · turn ${state.turn}`;
}

// --- the sheet ----------------------------------------------------------------

export interface LedgerScreen {
  readonly isOpen: boolean;
  /** Opens on one yield's tab: the one the chip that opened it named, or food. */
  open(voice?: YieldKey): void;
  close(): void;
  refresh(): void;
  dispose(): void;
}

interface LedgerScreenOptions {
  overlay: HTMLElement;
  body: HTMLElement;
  closeButton: HTMLElement;
  getState: () => GameState;
  getPlayerId: () => number;
  onOpen?: () => void;
}

/** The id of the list a tab controls. */
const PANEL_ID = 'ledger-panel';

/** The id of one yield's tab. */
function tabId(key: YieldKey): string {
  return `ledger-tab-${key}`;
}

/** One row: the heading's words and its figure. A row that pays nothing is dimmed and blank. */
function rowNode(row: LedgerRow, className: string): HTMLTableRowElement {
  const empty = row.amount === 0;
  const line = element('tr', empty ? `${className} is-empty` : className) as HTMLTableRowElement;
  line.dataset.line = row.key;
  const name = element('th', 'ldg-name', row.name) as HTMLTableCellElement;
  name.scope = 'row';
  const amount = element('td', row.amount < 0 ? 'ldg-figure is-cost' : 'ldg-figure', empty ? '' : ledgerFigure(row.amount));
  line.append(name, amount);
  return line;
}

/** A total's row: "Comes in" or "Each turn". */
function totalNode(name: string, figure: string, className: string): HTMLTableRowElement {
  const line = element('tr', className) as HTMLTableRowElement;
  const label = element('th', 'ldg-name', name) as HTMLTableCellElement;
  label.scope = 'row';
  line.append(label, element('td', 'ldg-figure', figure));
  return line;
}

/**
 * **One yield's list**, as the table the screen draws: the headings, then for
 * gold "Comes in" and the three costs, then "Each turn". Every figure comes from
 * `ledgerViewOf`.
 */
export function ledgerTableNode(view: LedgerView): HTMLTableElement {
  const table = element('table', 'ldg-table') as HTMLTableElement;
  table.append(element('caption', 'sr-only', `${voiceTitle(view.voice)} each turn, by where it comes from`));
  const heads = element('tbody', 'ldg-heads');
  for (const row of view.headings) heads.append(rowNode(row, 'ldg-row'));
  table.append(heads);
  if (view.costs.length > 0) {
    const income = element('tbody', 'ldg-income');
    income.append(totalNode(LEDGER_TOTAL_NAME.income, ledgerFigure(view.income), 'ldg-row is-total'));
    const costs = element('tbody', 'ldg-costs');
    for (const row of view.costs) costs.append(rowNode(row, 'ldg-row is-cost'));
    table.append(income, costs);
  }
  const foot = element('tfoot', 'ldg-net');
  foot.append(totalNode(LEDGER_TOTAL_NAME.net, signedLedgerFigure(view.net), 'ldg-row is-net'));
  table.append(foot);
  return table;
}

export function createLedgerScreen(options: LedgerScreenOptions): LedgerScreen {
  const { overlay, body, closeButton } = options;
  const subtitle = overlay.querySelector<HTMLElement>('.ledger-subtitle');
  /** The open tab. The chip that opened the sheet names it; forgotten on the way out. */
  let voice: YieldKey = LEDGER_VOICES[0]!;

  /** Opens another tab, and keeps the keyboard on the tab that is now open. */
  function choose(next: YieldKey): void {
    voice = next;
    draw();
    body.querySelector<HTMLElement>(`#${tabId(next)}`)?.focus({ preventScroll: true });
  }

  /**
   * The six tabs: a tab list with one tab selected, reached by Tab and moved
   * with the arrow keys (`onKey`), as the platform's tab pattern does it.
   */
  function drawTabs(): HTMLElement {
    const tabs = element('div', 'ldg-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Yields');
    for (const key of LEDGER_VOICES) {
      const open = key === voice;
      const tab = element('button', open ? 'ldg-tab is-open' : 'ldg-tab');
      tab.type = 'button';
      tab.id = tabId(key);
      tab.dataset.voice = key;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(open));
      tab.setAttribute('aria-controls', PANEL_ID);
      tab.tabIndex = open ? 0 : -1;
      tab.append(yieldMarkNode(key, true), element('span', 'ldg-tab-name', voiceTitle(key)));
      tab.addEventListener('click', () => choose(key));
      tabs.append(tab);
    }
    return tabs;
  }

  /** The open yield's list, with its mark set large and faint behind it. */
  function drawPanel(view: LedgerView): HTMLElement {
    const panel = element('div', 'ldg-panel');
    panel.id = PANEL_ID;
    panel.dataset.voice = view.voice;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tabId(view.voice));
    const device = element('span', 'ldg-device');
    device.setAttribute('aria-hidden', 'true');
    device.append(yieldMarkNode(view.voice));
    panel.append(device, ledgerTableNode(view));
    return panel;
  }

  function draw(): void {
    const state = options.getState();
    const playerId = options.getPlayerId();
    // A repaint (a turn resolving with the sheet up) must not drop the keyboard.
    const hadFocus = body.contains(document.activeElement);
    if (subtitle) subtitle.textContent = ledgerSubtitle(state, playerId);
    body.dataset.voice = voice;
    body.replaceChildren(drawTabs(), drawPanel(ledgerView(state, playerId, voice)));
    if (hadFocus) body.querySelector<HTMLElement>(`#${tabId(voice)}`)?.focus({ preventScroll: true });
  }

  /** Left and right move between the tabs, wrapping at the ends. */
  function onKey(event: KeyboardEvent): boolean {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return false;
    if (event.altKey || event.ctrlKey || event.metaKey) return false;
    const at = LEDGER_VOICES.indexOf(voice);
    const step = event.key === 'ArrowLeft' ? -1 : 1;
    event.preventDefault();
    event.stopPropagation();
    choose(LEDGER_VOICES[(at + step + LEDGER_VOICES.length) % LEDGER_VOICES.length]!);
    return true;
  }

  /**
   * The frame (`modalShell.ts`): `hidden` is the whole of the screen state, the
   * × and Escape arrive at one `close`, and the disposer is the game's. Because
   * the shell repaints a sheet that is already up, a second chip pressed while
   * the Ledger stands opens that yield's tab.
   */
  const shell = createModalShell({
    overlay,
    body,
    closeButton,
    draw,
    onOpen: () => options.onOpen?.(),
    onClose: () => {
      voice = LEDGER_VOICES[0]!;
    },
    onKey,
  });

  return {
    get isOpen(): boolean {
      return shell.isOpen;
    },
    open(next?: YieldKey): void {
      voice = next ?? LEDGER_VOICES[0]!;
      shell.open();
    },
    close: shell.close,
    refresh: shell.refresh,
    dispose: shell.dispose,
  };
}

/**
 * The Faith sheet: rites, the spread of the religion, and what it pays, on
 * three tabs. The tabs are Rites, Spread and Bonuses since the ruling "Faith
 * sheet, final design: approved with changes (2026-11-26)" in `docs/flags.md`.
 *
 * The sheet is called Faith since the ruling of 2026-10-15 (`docs/flags.md`
 * (ssssss) 4.7), because it holds rites and bonuses as well as the religion.
 * Every tab is the dark table, full screen, with the same head and tabs (the
 * user, 2026-11-26). Each tab is drawn by its own module:
 *
 *   - **Rites** (`ritesTab.ts`): the rites you know as tablets on a rail, your
 *     towns as tokens in a ring (a line for three towns or fewer), and the
 *     altar of the great rite among them. Hold a rite and drop it on a town or
 *     the altar.
 *   - **Spread** (`spreadTab.ts`): a chart of religious pressure, with the
 *     religious units called on it. Press a unit's portrait, then a town of
 *     yours: that press sends the ordinary purchase.
 *   - **Bonuses** (`bonusesTab.ts`): four figures, then your gods and your
 *     religion's beliefs as tablets, with the next belief lit among them.
 *
 * This module is the frame: the head (the religion's name, renamed in place;
 * the tabs; the faith bank), the conversation each tab keeps (the held rite,
 * the held unit and the chosen town, the news), and the commands the page
 * sends for it. The tab a seat last chose is remembered for that seat
 * (`faithTabFor`), as the city screen remembers its add-list tab: a fact about
 * the person at the keyboard, kept for the page's lifetime and never saved.
 *
 * **No retired piece is named on this sheet**, in a sentence or in a comment.
 * `test/ui/religionScreen.test.ts` checks this file, the tab modules, their
 * shared words (`faithReading.ts`, `riteWords.ts`) and the sheet's own block in
 * `index.html`. A screen that explained a mechanism the reducer refuses would
 * teach a player a rule that is not true.
 *
 * The frame is `modalShell.ts`, like every sheet: `hidden` is the whole of the
 * screen state, and the ×, Escape and a press on the ground arrive at one
 * `close`. Escape first lets go of what a tab holds (a dragged or held rite, a
 * held unit, a chosen town), and only then closes the sheet, through the
 * shell's `onKey`. The same hook gives the tabs their keys: 1 to 9 hold a rite
 * and B lights the best towns on Rites; + and - zoom and 0 frames your towns on
 * Spread.
 *
 * **The Spread chart is kept between paints** (`createSpreadChart`). It builds
 * its land, lines and towns only when what they show changes, and a change of
 * the conversation (a unit held, a town chosen) only patches classes and
 * redraws the side (`repaintSpread`). The board's readings for it are kept
 * while the board is unchanged (`spreadReadings`).
 *
 * Nothing on this screen is state. Every figure is a reading of the game, and
 * every change is a command the page sends: a purchase, a rename, a rite in a
 * town (`performRite`), the great rite over the realm (`greatRite`), or a
 * prophet's belief (`gainBelief`).
 */

import { createModalShell } from './modalShell';
import { type CardImpactSheet, cardImpactSheet } from '../sim/cardImpact';
import { readEmpire } from '../sim/readings';
import {
  RELIGION_NAME_LIMIT,
  cityRites,
  gainBeliefError,
  greatRiteError,
  renameReligionError,
  riteError,
} from '../sim/religion';
import { type PurchasableItem, type PurchaseCurrency, purchaseError } from '../sim/purchase';
import type { RiteId } from '../sim/religionData';
import { type GameState, hasEndedTurn, playerById } from '../sim/state';
import type { UnitTypeId } from '../sim/unitData';
import { unitDef } from '../sim/unitData';
import { element } from './dom';
import { bindObjectHover } from './objectHover';
import { tileOwnerCityId } from '../sim/cities';
import { cityDisplayName } from './cityDisplay';
import { netFigure, signedFigure } from './figures';
import { yieldMarkNode } from './yieldMark';
import {
  type RiteDropTarget,
  type RitesTabDrawing,
  type RitesTabModel,
  type RitesView,
  RITES_WORDS,
  createRiteDrag,
  createRiteReadingCache,
  drawRitesTab,
  escapeRites,
  freshRitesView,
  greatRiteNews,
  holdRite,
  letGoRite,
  lightBest,
  noteNews,
  refusedNews,
  ritesBankElement,
  ritesCount,
  ritesTabModel,
  settleNews,
  startedNews,
  stepBestCount,
} from './ritesTab';
import { type NextBelief, bonusesTabModel, drawBonusesTab } from './bonusesTab';
import {
  type SpreadChart,
  type SpreadGates,
  type SpreadView,
  type SpreadWorld,
  createSpreadChart,
  drawSpreadSide,
  drawPressurePreview,
  freshSpreadView,
  inFieldElement,
  railTypes,
  spreadGates,
  spreadScene,
  spreadWorld,
  unitItem,
} from './spreadTab';
import { type ReligionReading, religionReading } from './faithReading';

/**
 * The words and readings other modules have always imported from this sheet,
 * now kept in `faithReading.ts` and `riteWords.ts` so the tab modules can share
 * them, and handed on from here by name.
 */
export {
  type FollowingCityLine,
  type ReligionHouse,
  type ReligionReading,
  AXIS_MARK,
  POOL_WORD,
  SLOT_GLYPH,
  beliefCardType,
  beliefOfferEyebrow,
  poolTechName,
  pressureLedgerText,
  priceLedgerText,
  religionReading,
} from './faithReading';
export { riteGrantWords, riteTeacherName } from './riteWords';

// --- the three tabs -------------------------------------------------------------

/** The Faith sheet's three tabs. */
type FaithTab = 'rites' | 'spread' | 'bonuses';

/**
 * The tabs in the order they are drawn, with their labels. The ruling of
 * 2026-11-26 ("Faith sheet, final design"): Rites, Spread, Bonuses.
 */
export const FAITH_TABS: readonly { tab: FaithTab; label: string }[] = [
  { tab: 'rites', label: 'Rites' },
  { tab: 'spread', label: 'Spread' },
  { tab: 'bonuses', label: 'Bonuses' },
];

/**
 * **The sheet's head** (Quiet Table, build stage 3): the religion's name, and
 * on one fine line its holy city and the number of towns that follow it. A seat
 * with no religion keeps the sheet's own name.
 */
export const FAITH_HEAD_WORDS = {
  title: 'Faith',
  none: 'no religion founded yet',
  facts: (holyCity: string | null, towns: number): string =>
    [holyCity === null ? null : `holy city ${holyCity}`, `${towns} ${towns === 1 ? 'town follows' : 'towns follow'}`]
      .filter((part): part is string => part !== null)
      .join(' · '),
} as const;

/** The head's title and fine line for a seat, read off the board. */
export function faithHeadWords(state: GameState, seat: number, reading = religionReading(state, seat)): { title: string; facts: string } {
  const mine = reading.religion;
  if (mine === null) return { title: FAITH_HEAD_WORDS.title, facts: FAITH_HEAD_WORDS.none };
  const site = mine.holySite;
  const cityId = site === undefined ? null : tileOwnerCityId(state, site.col, site.row);
  const holy = cityId === null ? undefined : state.cities.find((city) => city.id === cityId);
  return {
    title: mine.name,
    facts: FAITH_HEAD_WORDS.facts(holy === undefined ? null : cityDisplayName(state, holy), reading.following.length),
  };
}

/**
 * The tab each seat last chose. Module state rather than game state, for the
 * reason the city screen's add-list tab is (`addTab` in `cityPanel.ts`): which
 * tab a player last looked at is a fact about the person at the keyboard, it is
 * not in the save, and it resets when the page does. Kept per seat because a
 * hot-seat game passes the keyboard round. Read and written by seat id only;
 * nothing walks it.
 */
const tabBySeat = new Map<number, FaithTab>();

/** The tab this seat sees when the sheet opens: the one it last chose, or Rites. */
export function faithTabFor(seat: number): FaithTab {
  return tabBySeat.get(seat) ?? 'rites';
}

/** Remembers a seat's choice of tab. */
export function chooseFaithTab(seat: number, tab: FaithTab): void {
  tabBySeat.set(seat, tab);
}

/** The head's bank on Spread and Bonuses: the faith held and what comes in a turn, with an optional slot after them. */
export function faithBankElement(state: GameState, seat: number, slot: HTMLElement | null = null): HTMLElement {
  const bank = element('div', 'rt-bank');
  const pool = playerById(state, seat)?.faithPool ?? 0;
  const held = element('span', 'rt-fig is-lit rt-bank-faith');
  held.dataset.voice = 'faith';
  held.append(element('b', '', netFigure(pool)), yieldMarkNode('faith'));
  held.setAttribute('aria-label', `${netFigure(pool)} faith`);
  bank.append(held);
  bank.append(element('span', 'rt-bank-rate', `${signedFigure(readEmpire(state, seat).totals.faith)} ${RITES_WORDS.aTurn}`));
  if (slot !== null) bank.append(slot);
  return bank;
}

export interface ReligionScreen {
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  /**
   * Opens the sheet on the Rites tab with the keyboard on this town: the city
   * screen's way in, from its Faith card, and End Turn's "Renew rites".
   */
  openRitesFor(cityId: number): void;
  /** Temporarily show one town's incoming sources without changing the selected town. */
  previewPressure(cityId: number | null): void;
  /** The state changed. Redraws if the screen is up; cheap enough to call always. */
  refresh(): void;
  dispose(): void;
}

interface ReligionScreenOptions {
  signal?: AbortSignal;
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
  /** Sends the purchase. The screen never mutates state itself. */
  buy: (cityId: number, item: PurchasableItem, currency: PurchaseCurrency) => void;
  /**
   * Lights cells on the map. No tab asks for it, because every tab covers the
   * whole window; closing the sheet still clears what is lit.
   */
  onPreview?: (cells: readonly import('./mapView').CellRef[]) => void;
  /**
   * Starts a rite in a town: one `performRite` command, which the page sends
   * through `controls.performRite`. Optional, so a page without it still draws
   * the Rites tab, and a press on a town does nothing.
   */
  performRite?: (cityId: number, rite: RiteId) => void;
  /** Hosts that support explicit replacements may offer occupied towns as targets. */
  replaceRite?: (cityId: number, rite: RiteId, previous: readonly RiteId[]) => void;
  /**
   * Starts the great rite over the whole realm: one `greatRite` command, with
   * no prophet (the ruling of 2026-11-26).
   * Optional for `performRite`'s reason.
   */
  sayRiteOverRealm?: (rite: RiteId) => void;
  /**
   * Draws the next belief with a prophet that has both charges: one
   * `gainBelief` command, and the belief draft opens (Bonuses, the ruling of
   * 2026-11-26). Optional for `performRite`'s reason.
   */
  drawBelief?: (unitId: number) => void;
  /**
   * Opens a town's city screen. The page passes it; no tab draws a link with it
   * today. The city panel pass is to link a town's rite to this sheet
   * (`docs/flags.md`).
   */
  openCity?: (cityId: number) => void;
  /**
   * Sends `renameReligion`. Optional, so a page with no religion verb wired
   * simply shows the name as a heading rather than as a field.
   */
  rename?: (name: string) => void;
  /** Said in the manicule line: a refusal, in the reducer's own words. */
  onRefuse?: (message: string) => void;
  onOpen?: () => void;
  /**
   * The sheet was closed, by ×, Escape or a press on the ground. The page
   * uses it to answer End Turn's "Renew rites" prompt (batch RT1).
   */
  onClose?: () => void;
}

export function createReligionScreen(options: ReligionScreenOptions): ReligionScreen {
  const { overlay, body, closeButton, trigger } = options;

  /**
   * The half of the Rites tab's previews that is a reading of the **real**
   * board, taken once a draw and shared by every preview (`cardImpactSheet`,
   * batch H18), the Statecraft sheet's own bargain.
   *
   * Its lifetime is **one draw**: the reducer mutates `GameState` in place, so a
   * sheet kept past the next command would answer with a board the game has
   * moved on from. Set and let go in `draw`, stored nowhere.
   */
  let sheet: CardImpactSheet | null = null;

  /** The seat's faith bank now. */
  function bankOf(state: GameState, seat: number): number {
    return playerById(state, seat)?.faithPool ?? 0;
  }

  /** Why nothing may be sent now: the seat has ended its turn. */
  function pausedWords(state: GameState, seat: number): string | null {
    return hasEndedTurn(state, seat) ? `You have ended turn ${state.turn}` : null;
  }

  // --- the Rites tab ------------------------------------------------------------

  /** The Rites tab's conversation (`RitesView`), and the seat it belongs to. */
  let ritesView: RitesView = freshRitesView();
  let ritesSeat: number | null = null;
  /** The town `openRitesFor` asked about: its token takes the keyboard once the sheet is up. */
  let pendingTown: number | null = null;
  /** The `data-key` the next paint gives the keyboard to, or `null` to keep what had it. */
  let focusKey: string | null = null;
  /** The previews and tablet voices, kept while the board is unchanged. */
  const riteReadings = createRiteReadingCache();
  /** The tab as drawn now, so a drag can name what is under it and a repaint can stop its observer. */
  let ritesDrawing: RitesTabDrawing | null = null;

  /** The conversation for this seat; a seat that changed under the sheet starts afresh. */
  function viewFor(seat: number): RitesView {
    if (ritesSeat !== seat) {
      ritesView = freshRitesView();
      ritesSeat = seat;
    }
    return ritesView;
  }

  /** The Rites tab's model, read with this paint's shared sheet when a paint is under way. */
  function ritesModel(state: GameState, seat: number): RitesTabModel {
    return ritesTabModel(state, seat, viewFor(seat), riteReadings.readings(state, seat, sheet ?? undefined), !!options.replaceRite);
  }

  /** Says a refusal on the tab, in the rule's own words, and shakes what refused. */
  function refuse(text: string, at: number | 'altar' | 'best' | null): void {
    ritesView = noteNews(viewFor(options.getPlayerId()), refusedNews(options.getState(), text, at));
  }

  /**
   * Starts the held rite in one town: one `performRite` command, sent by the
   * page. The gate is asked again first, because the token was drawn against
   * the board as it stood; a refusal is said in the reducer's own words
   * instead of being sent. Whether the command was taken is read off the board
   * afterwards (the town keeps the rite). True when it was.
   */
  function sendRite(cityId: number, rite: RiteId, replace?: readonly RiteId[]): boolean {
    const send = options.performRite;
    if (send === undefined) return false;
    const state = options.getState();
    const seat = options.getPlayerId();
    const refusal = riteError(state, seat, cityId, rite, replace);
    if (refusal !== null) {
      refuse(refusal, cityId);
      return false;
    }
    if (replace) options.replaceRite?.(cityId, rite, replace);
    else send(cityId, rite);
    const after = options.getState();
    const city = after.cities.find((one) => one.id === cityId);
    // Among the rites it keeps, so a second rite under The Double Feast
    // (Devotion batch DV8) counts too.
    return city !== undefined && cityRites(after, city).includes(rite);
  }

  /** The turn is over for this seat: nothing can start until the next one. */
  function pausedRefusal(): boolean {
    const state = options.getState();
    const seat = options.getPlayerId();
    const model = ritesModel(state, seat);
    if (model.paused === null) return false;
    refuse(model.paused, null);
    return true;
  }

  /**
   * A press on a town, or a drop on it: the held rite starts there at once.
   * A press keeps the rite held, so the next town is one more press; a drop
   * that is taken lets it go (`letGo`), as the mock-up does.
   */
  function startRite(cityId: number, letGo: boolean): void {
    const rite = viewFor(options.getPlayerId()).held;
    if (rite === null || pausedRefusal()) {
      draw();
      return;
    }
    const seat = options.getPlayerId();
    const before = bankOf(options.getState(), seat);
    const replace = options.replaceRite ? ritesDrawing?.replacements.get(cityId) : undefined;
    if (sendRite(cityId, rite, replace)) {
      const after = options.getState();
      const view = noteNews(viewFor(seat), startedNews(after, seat, rite, [cityId], before, bankOf(after, seat)));
      ritesView = letGo ? { ...view, held: null } : view;
    }
    draw();
  }

  /**
   * "Light the best N": N ordinary `performRite` commands, in rank order, as
   * the model lists the towns. It stops at the first refusal and says it.
   */
  function startBest(): void {
    const state = options.getState();
    const seat = options.getPlayerId();
    const model = ritesModel(state, seat);
    const best = model.best;
    if (best === null || pausedRefusal()) {
      draw();
      return;
    }
    if (!best.enabled) {
      const first = best.cityIds[0];
      const refusal = first === undefined ? null : riteError(state, seat, first, best.rite);
      refuse(refusal ?? 'No free town can take it', 'best');
      draw();
      return;
    }
    const before = bankOf(state, seat);
    const started = lightBest(best.cityIds, (cityId) => sendRite(cityId, best.rite));
    const refused = started.length < best.cityIds.length;
    if (started.length > 0) {
      const after = options.getState();
      const news = startedNews(after, seat, best.rite, started, before, bankOf(after, seat));
      // A refusal part of the way keeps its words, and the towns already started still stamp.
      const said = refused && ritesView.news !== null ? { say: ritesView.news.say, refused: ritesView.news.refused } : {};
      ritesView = noteNews(viewFor(seat), { ...news, ...said });
    }
    draw();
  }

  /**
   * The altar: one `greatRite` command, asked of `greatRiteError` again first.
   * Taken when the bank paid for it; the rite is then let go, as the mock-up
   * does, and every town now keeping it is stamped.
   */
  function sayOverRealm(): void {
    const send = options.sayRiteOverRealm;
    const seat = options.getPlayerId();
    const rite = viewFor(seat).held;
    if (send === undefined || rite === null || pausedRefusal()) {
      draw();
      return;
    }
    const state = options.getState();
    const refusal = greatRiteError(state, seat, rite);
    if (refusal !== null) {
      refuse(refusal, 'altar');
      draw();
      return;
    }
    const before = bankOf(state, seat);
    send(rite);
    const after = options.getState();
    const bank = bankOf(after, seat);
    if (bank < before) {
      const towns = after.cities
        .filter((city) => city.ownerId === seat && cityRites(after, city).includes(rite))
        .map((city) => city.id);
      ritesView = noteNews(letGoRite(viewFor(seat)), greatRiteNews(after, seat, rite, towns, before, bank));
      focusKey = 'altar';
    }
    draw();
  }

  /** Holds a rite, or lets it go if it is the one held. */
  function hold(rite: RiteId): void {
    ritesView = holdRite(viewFor(options.getPlayerId()), rite);
    focusKey = `rite:${rite}`;
    draw();
  }

  // The standalone sheet keeps its caption. The court projects each label beside its object.
  const hover = () => overlay.closest('[data-live]') ? bindObjectHover : undefined;

  /** The tab, drawn from its model, with the sheet's verbs. */
  function drawRites(model: RitesTabModel): RitesTabDrawing {
    ritesDrawing?.dispose();
    const drawing = drawRitesTab(model, {
      hover: hover(),
      hold,
      letGo: () => {
        ritesView = letGoRite(viewFor(options.getPlayerId()));
        draw();
      },
      startIn: (cityId) => {
        focusKey = `town:${cityId}`;
        startRite(cityId, false);
      },
      startBest: () => {
        focusKey = 'best';
        startBest();
      },
      stepBest: (delta) => {
        ritesView = stepBestCount(viewFor(options.getPlayerId()), delta, model.best?.max ?? 1);
        draw();
      },
      greatRite: () => {
        focusKey = 'altar';
        sayOverRealm();
      },
    });
    ritesDrawing = drawing;
    // The news moves once: the next paint shows it still, without the stamp.
    ritesView = settleNews(ritesView);
    return drawing;
  }

  /**
   * The drag of a rite from the rail (`createRiteDrag`). Made once for the
   * sheet: the tab is drawn again when the drag picks a rite up, so the drag
   * cannot live on the tab. A drop on a town that takes the rite lets it go,
   * and a drop that is refused keeps it held, with the refusal said.
   */
  const sheetElement = body.closest<HTMLElement>('.statecraft-sheet') ?? overlay;
  const drag = createRiteDrag(body, sheetElement, {
    pickUp: (rite) => {
      const view = viewFor(options.getPlayerId());
      ritesView = view.held === rite ? { ...view, news: null } : holdRite(view, rite);
      draw();
    },
    over: (target: RiteDropTarget) => ritesDrawing?.sayFor(target?.element ?? null),
    drop: (_rite, target) => {
      if (target === null) {
        ritesView = letGoRite(viewFor(options.getPlayerId()));
        draw();
      } else if (target.kind === 'altar') {
        focusKey = 'altar';
        sayOverRealm();
      } else {
        // The keyboard goes where the rite landed, so the news about it stays in view.
        focusKey = `town:${target.cityId}`;
        startRite(target.cityId, true);
      }
    },
    cancel: () => {
      ritesView = letGoRite(viewFor(options.getPlayerId()));
      draw();
    },
  });

  // --- the Spread tab -------------------------------------------------------------

  /** The Spread tab's conversation, and the seat it belongs to. */
  let spreadView: SpreadView = freshSpreadView();
  let spreadSeat: number | null = null;
  /** The chart, made the first time the tab is drawn and kept for the sheet's life. */
  let spreadChart: SpreadChart | null = null;
  /** The side as drawn now, so a change of the conversation can replace it alone. */
  let spreadSide: HTMLElement | null = null;
  let hoveredTown: number | null = null;
  function previewPressure(cityId: number | null): void {
    hoveredTown = cityId;
    if (!spreadSide || !spreadKept) return;
    spreadSide.querySelector('.sp-preview')?.remove();
    if (cityId === null) return;
    const preview = drawPressurePreview(spreadKept.world, cityId, spreadViewFor(spreadKept.seat));
    if (preview) spreadSide.querySelector('.sp-card')?.after(preview);
  }
  /**
   * The board's readings the tab draws from, kept while the board is unchanged:
   * the world (towns, lines, the table) and the purchase gates. The key is the
   * state, its revision, the turn and the seat.
   */
  let spreadKept: { state: GameState; revision: number; turn: number; seat: number; world: SpreadWorld; gates: SpreadGates } | null = null;

  function spreadReadings(state: GameState, seat: number): { world: SpreadWorld; gates: SpreadGates } {
    const kept = spreadKept;
    if (kept !== null && kept.state === state && kept.revision === state.revision && kept.turn === state.turn && kept.seat === seat) {
      return kept;
    }
    const fresh = { state, revision: state.revision, turn: state.turn, seat, world: spreadWorld(state, seat), gates: spreadGates(state, seat) };
    spreadKept = fresh;
    return fresh;
  }

  /** The conversation for this seat; a seat that changed under the sheet starts afresh. */
  function spreadViewFor(seat: number): SpreadView {
    if (spreadSeat !== seat) {
      spreadView = freshSpreadView();
      spreadSeat = seat;
    }
    return spreadView;
  }

  function chart(): SpreadChart {
    spreadChart ??= createSpreadChart({ town: pressTown });
    return spreadChart;
  }

  /** The side, drawn from this conversation, with the tab's verbs. */
  function drawSide(world: SpreadWorld, gates: SpreadGates, view: SpreadView): HTMLElement {
    const state = options.getState();
    const seat = options.getPlayerId();
    const scene = spreadScene(state, seat, world, view, gates);
    chart().setScene(world, scene, view);
    return drawSpreadSide(world, scene, view, {
      pick: (type) => {
        const now = spreadViewFor(seat);
        spreadView = { ...now, held: now.held === type ? null : type, news: null };
        focusKey = `unit:${type}`;
        repaintSpread();
      },
      callHere: (cityId, type) => {
        focusKey = `here:${type}`;
        callUnit(cityId, type);
      },
      filter: (religion) => {
        const now = spreadViewFor(seat);
        spreadView = { ...now, religion: now.religion === religion ? null : religion };
        focusKey = `religion:${religion}`;
        repaintSpread();
      },
    });
  }

  /**
   * A change of the conversation only: the chart's classes and the side, and
   * nothing else. The chart is not built again and the head is unchanged.
   */
  function repaintSpread(): void {
    const state = options.getState();
    const seat = options.getPlayerId();
    if (faithTabFor(seat) !== 'spread' || spreadSide === null || !shell.isOpen) {
      draw();
      return;
    }
    const before = measure();
    const { world, gates } = spreadReadings(state, seat);
    const side = drawSide(world, gates, spreadViewFor(seat));
    spreadSide.replaceWith(side);
    spreadSide = side;
    if (hoveredTown !== null) previewPressure(hoveredTown);
    const asked = focusKey;
    focusKey = null;
    giveBackFocus(asked ?? before.focus);
  }

  /** A town's mark was pressed: call the held unit there, or choose the town. */
  function pressTown(cityId: number): void {
    const seat = options.getPlayerId();
    const view = spreadViewFor(seat);
    focusKey = `town:${cityId}`;
    if (view.held !== null) {
      const { world } = spreadReadings(options.getState(), seat);
      const town = world.towns.find((one) => one.id === cityId);
      if (town !== undefined && town.mine) {
        callUnit(cityId, view.held);
        return;
      }
      spreadView = { ...view, news: { say: 'A unit is called in a town of yours.', refused: cityId, called: null } };
      repaintSpread();
      return;
    }
    spreadView = { ...view, selected: view.selected === cityId ? null : cityId, news: null };
    repaintSpread();
  }

  /**
   * Calls a unit in a town of the seat's own: one `purchaseItem` command, sent
   * by the page. The gate is asked again first, because the chart was drawn
   * against the board as it stood; a refusal is said in the reducer's own
   * words instead of being sent. Whether it was taken is read off the bank.
   */
  function callUnit(cityId: number, type: UnitTypeId): void {
    const state = options.getState();
    const seat = options.getPlayerId();
    const view = spreadViewFor(seat);
    const item = unitItem(type);
    const refusal = pausedWords(state, seat) ?? purchaseError(state, seat, cityId, item, 'faith');
    if (refusal !== null) {
      spreadView = { ...view, news: { say: refusal, refused: cityId, called: null } };
      repaintSpread();
      return;
    }
    const before = bankOf(state, seat);
    options.buy(cityId, item, 'faith');
    const after = options.getState();
    if (bankOf(after, seat) < before) {
      const city = after.cities.find((one) => one.id === cityId);
      const where = city === undefined ? '' : ` in ${cityDisplayName(after, city)}`;
      spreadView = {
        held: null,
        selected: cityId,
        religion: view.religion,
        news: { say: `${unitDef(type).name} called${where}.`, refused: null, called: { cityId, type } },
      };
    }
    draw();
  }

  /** The Spread tab: the kept chart, brought up to date, and a fresh side. */
  function drawSpread(state: GameState, seat: number): HTMLElement {
    const { world, gates } = spreadReadings(state, seat);
    const tab = element('section', 'sp-tab');
    tab.setAttribute('aria-label', 'Spread');
    tab.style.setProperty('--sp-own', world.towns.find((town) => town.mine)?.ring ?? 'var(--y-gold-lit)');
    const stage = chart();
    stage.setWorld(state, world);
    const side = drawSide(world, gates, spreadViewFor(seat));
    spreadSide = side;
    tab.append(stage.root, side);
    return tab;
  }

  // --- the Bonuses tab -------------------------------------------------------------

  /** What the next belief's place says after its button was pressed, until the sheet closes or the tab changes. */
  let bonusesDone: string | null = null;

  /** The unit row that founds a religion and draws its beliefs: read by its marker. */
  function prophetType(): UnitTypeId | null {
    return railTypes().find((type) => unitDef(type).prophesies === true) ?? null;
  }

  /** The next belief's button: the prophet's own command, or the purchase of one. */
  function nextBelief(act: NonNullable<NextBelief['act']>): void {
    const state = options.getState();
    const seat = options.getPlayerId();
    focusKey = 'next';
    if (act.kind === 'draw') {
      const refusal = pausedWords(state, seat) ?? gainBeliefError(state, seat, act.unitId);
      if (refusal !== null || options.drawBelief === undefined) {
        if (refusal !== null) options.onRefuse?.(refusal);
        draw();
        return;
      }
      bonusesDone = 'The belief draft opens.';
      options.drawBelief(act.unitId);
      draw();
      return;
    }
    const type = prophetType();
    if (type === null) return;
    const item = unitItem(type);
    const refusal = pausedWords(state, seat) ?? purchaseError(state, seat, act.cityId, item, 'faith');
    if (refusal !== null) {
      options.onRefuse?.(refusal);
      draw();
      return;
    }
    const before = bankOf(state, seat);
    options.buy(act.cityId, item, 'faith');
    const after = options.getState();
    if (bankOf(after, seat) < before) {
      const city = after.cities.find((one) => one.id === act.cityId);
      bonusesDone = `${unitDef(type).name} called${city === undefined ? '' : ` in ${cityDisplayName(after, city)}`}.`;
    }
    draw();
  }

  /** The Bonuses tab: its model and its drawing. */
  function drawBonuses(state: GameState, seat: number): HTMLElement {
    return drawBonusesTab(bonusesTabModel(state, seat), { next: nextBelief, hover: hover() }, bonusesDone);
  }

  // --- the frame: the name, the tabs, the bank, and one paint ------------------------

  /** The row over every tab: the three tabs, and the faith bank. */
  function drawHead(state: GameState, seat: number, tab: FaithTab, rites: RitesTabModel | null): HTMLElement {
    const head = element('div', 'faith-head');
    const tabs = element('div', 'faith-tabs');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Faith sheet tabs');
    for (const { tab: which, label } of FAITH_TABS) {
      const on = which === tab;
      const button = element('button', on ? 'faith-tab is-on' : 'faith-tab');
      button.type = 'button';
      button.dataset.key = `tab:${which}`;
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.append(element('span', 'faith-tab-label', label));
      if (which === 'rites') button.append(element('span', 'faith-tab-count', ritesCount(state, seat)));
      button.addEventListener('click', () => {
        if (which !== faithTabFor(seat)) bonusesDone = null;
        chooseFaithTab(seat, which);
        draw();
      });
      tabs.append(button);
    }
    head.append(tabs);
    // The Rites tab's head carries the faith, what comes in a turn and the price
    // of a rite (the approved mock-up); Spread carries the units in the field.
    if (rites !== null) head.append(ritesBankElement(rites));
    else if (tab === 'spread') head.append(faithBankElement(state, seat, inFieldElement(spreadInField(state, seat))));
    else head.append(faithBankElement(state, seat));
    return head;
  }

  /** How many of the seat's religious units are in the field. */
  function spreadInField(state: GameState, seat: number): number {
    const types = new Set(railTypes());
    return state.units.filter((unit) => unit.ownerId === seat && types.has(unit.type)).length;
  }

  /** Where things stood before a repaint, so the repaint can keep them. */
  interface Layout {
    tab: string | null;
    scroll: number;
    /** The `data-key` of the control that had the keyboard. */
    focus: string | null;
  }

  /** Set when the sheet opens: the first paint of a visit keeps nothing from the last one. */
  let fresh = true;

  function measure(): Layout {
    const panel = body.querySelector<HTMLElement>('.faith-panel');
    const active = document.activeElement;
    const focus =
      active instanceof HTMLElement && body.contains(active)
        ? (active.closest<HTMLElement>('[data-key]')?.dataset.key ?? null)
        : null;
    return { tab: panel?.dataset.tab ?? null, scroll: panel?.scrollTop ?? 0, focus };
  }

  /**
   * Gives the keyboard to a control by its `data-key`. On the Rites tab a
   * control that is gone after a start (the stepper of a rite let go) hands it
   * to the held rite's tablet.
   */
  function giveBackFocus(key: string | null): void {
    if (key === null) return;
    let target = body.querySelector<HTMLElement>(`[data-key="${key}"]`);
    if (target === null && ritesView.held !== null) {
      target = body.querySelector<HTMLElement>(`[data-key="rite:${ritesView.held}"]`);
    }
    target?.focus({ preventScroll: true });
  }

  /** After a paint: the scroll and the keyboard, kept from before it, or the key a press asked for. */
  function settle(panel: HTMLElement, tab: FaithTab, before: Layout | null): void {
    if (before !== null && before.tab === tab) panel.scrollTop = before.scroll;
    const asked = focusKey;
    focusKey = null;
    if (asked !== null) giveBackFocus(asked);
    else if (before !== null) giveBackFocus(before.focus);
  }

  function draw(): void {
    sheet = cardImpactSheet(options.getState(), options.getPlayerId());
    try {
      paint();
    } finally {
      sheet = null;
    }
  }

  /**
   * The sheet's head: the religion's name, and its holy city and towns on one
   * fine line. With a religion founded and the rename verb wired, the name is a
   * field: renaming changes no rule, so it is edited in place. A refusal is the
   * reducer's own sentence in the manicule line, and the field goes back to the
   * name it had.
   */
  function paintTitle(state: GameState, seat: number, reading: ReligionReading): void {
    const words = faithHeadWords(state, seat, reading);
    const titles = overlay.querySelector<HTMLElement>('.statecraft-head-titles');
    const title = titles?.querySelector<HTMLElement>('.statecraft-title');
    if (titles === null || titles === undefined || title === null || title === undefined) return;
    const rename = options.rename;
    if (reading.religion !== null && rename !== undefined) {
      let field = title.querySelector<HTMLInputElement>('.faith-rename');
      if (field === null) {
        field = document.createElement('input');
        field.type = 'text';
        field.className = 'faith-rename';
        field.maxLength = RELIGION_NAME_LIMIT;
        field.dataset.key = 'rename';
        field.setAttribute('aria-label', 'The name of your religion');
        const input = field;
        const send = (): void => {
          const now = options.getState();
          const who = options.getPlayerId();
          const had = faithHeadWords(now, who).title;
          const next = input.value.trim();
          if (next === had) return;
          const problem = renameReligionError(now, who, next);
          if (problem !== null) {
            options.onRefuse?.(problem);
            input.value = had;
            return;
          }
          rename(next);
        };
        field.addEventListener('change', send);
        field.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') input.blur();
        });
        title.replaceChildren(field);
      }
      if (document.activeElement !== field) field.value = words.title;
      field.style.width = `${Math.max(6, words.title.length + 1)}ch`;
    } else {
      title.textContent = words.title;
    }
    let facts = titles.querySelector<HTMLElement>('.faith-head-facts');
    if (facts === null) {
      facts = element('p', 'eyebrow faith-head-facts');
      titles.append(facts);
    }
    facts.textContent = words.facts;
  }

  function paint(): void {
    const state = options.getState();
    const seat = options.getPlayerId();
    const before = fresh ? null : measure();
    fresh = false;
    ritesDrawing?.dispose();
    ritesDrawing = null;
    spreadSide = null;
    hoveredTown = null;
    body.replaceChildren();
    if (!playerById(state, seat)) return;
    const tab = faithTabFor(seat);
    // Every tab is the dark table; the stylesheet reads which tab is open here.
    overlay.dataset.faithTab = tab;
    const reading = religionReading(state, seat);
    paintTitle(state, seat, reading);
    const rites = tab === 'rites' ? ritesModel(state, seat) : null;
    body.append(drawHead(state, seat, tab, rites));
    const panel = element('div', `faith-panel is-${tab}`);
    panel.dataset.tab = tab;
    const drawing = rites === null ? null : drawRites(rites);
    if (drawing !== null) panel.append(drawing.element);
    else if (tab === 'spread') panel.append(drawSpread(state, seat));
    else panel.append(drawBonuses(state, seat));
    body.append(panel);
    // Laid out at once for the field's size; the drawing's observer follows a resize.
    drawing?.place();
    if (tab === 'spread') spreadChart?.place();
    settle(panel, tab, before);
  }

  /**
   * The frame (`modalShell.ts`). Opening forgets the last visit's held rite,
   * held unit and news (`onShow`); closing drops a drag and tells the page
   * (`onClose`). The shell's `onKey` gives the tabs their keys: Escape lets go
   * of what a tab holds before the shell closes the sheet; on Rites 1 to 9 hold
   * the rite on that tablet and B lights the best towns; on Spread + and -
   * zoom, 0 frames your towns, and the arrows pan the chart while it has the
   * keyboard.
   */
  const shell = createModalShell({
    overlay,
    body,
    closeButton,
    trigger,
    doors: options.doors,
    onOpen: () => options.onOpen?.(),
    onShow: () => {
      ritesView = freshRitesView();
      ritesSeat = options.getPlayerId();
      spreadView = freshSpreadView();
      spreadSeat = options.getPlayerId();
      bonusesDone = null;
      fresh = true;
    },
    onClose: () => {
      drag.cancel();
      options.onPreview?.([]);
      options.onClose?.();
    },
    onKey: (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return false;
      const claim = (): true => {
        event.preventDefault();
        event.stopPropagation();
        return true;
      };
      const tab = faithTabFor(options.getPlayerId());
      if (tab === 'spread') return spreadKey(event, claim);
      if (tab !== 'rites') return false;
      if (event.key === 'Escape') {
        if (drag.dragging) {
          drag.cancel();
          return claim();
        }
        const next = escapeRites(ritesView);
        if (next === null) return false;
        ritesView = next;
        draw();
        return claim();
      }
      if (/^[1-9]$/.test(event.key)) {
        const tablet = body.querySelectorAll<HTMLElement>('.rt-tablet')[Number(event.key) - 1];
        const rite = tablet?.dataset.rite as RiteId | undefined;
        if (rite === undefined) return false;
        hold(rite);
        return claim();
      }
      if ((event.key === 'b' || event.key === 'B') && ritesView.held !== null) {
        startBest();
        return claim();
      }
      return false;
    },
    onDispose: () => {
      drag.dispose();
      ritesDrawing?.dispose();
      ritesDrawing = null;
      spreadChart?.dispose();
      spreadChart = null;
    },
    draw,
  });

  /**
   * The Spread tab's keys. Escape lets go of a held unit first, then of the
   * chosen town and the religion picked out, and only then closes the sheet.
   */
  function spreadKey(event: KeyboardEvent, claim: () => true): boolean {
    const seat = options.getPlayerId();
    const view = spreadViewFor(seat);
    if (event.key === 'Escape') {
      if (view.held !== null) {
        spreadView = { ...view, held: null, news: null };
        repaintSpread();
        return claim();
      }
      if (view.selected !== null || view.religion !== null) {
        spreadView = { ...view, selected: null, religion: null, news: null };
        repaintSpread();
        return claim();
      }
      return false;
    }
    if ((event.target as HTMLElement | null)?.tagName === 'INPUT') return false;
    if (spreadChart?.handleKey(event) === true) return claim();
    return false;
  }

  /** The town `openRitesFor` named takes the keyboard, once the sheet has given it to the ×. */
  function focusPendingTown(): void {
    if (pendingTown === null) return;
    body.querySelector<HTMLElement>(`[data-key="town:${pendingTown}"]`)?.focus({ preventScroll: true });
    pendingTown = null;
  }

  return {
    get isOpen(): boolean {
      return shell.isOpen;
    },
    open: shell.open,
    close: shell.close,
    toggle: shell.toggle,
    /**
     * Opens the sheet on the Rites tab with the keyboard on this town. There
     * is no other state for a town (the user, 2026-11-26: "I dont think we
     * need a special state from opening it from a specific city").
     */
    openRitesFor(cityId: number): void {
      const seat = options.getPlayerId();
      chooseFaithTab(seat, 'rites');
      pendingTown = cityId;
      if (shell.isOpen) shell.refresh();
      else shell.open();
      focusPendingTown();
    },
    previewPressure,
    refresh: shell.refresh,
    dispose: shell.dispose,
  };
}

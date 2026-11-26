/**
 * The Faith sheet: rites, the bonuses your religion pays, and the religion
 * itself, on three tabs (`docs/plans/faith-screen-f1.md`; batches UX9 to UX11
 * in `docs/plans/hud-ux-decisions.md`, "Build plan").
 *
 * The sheet is called Faith since the ruling of 2026-10-15 (`docs/flags.md`
 * (ssssss) 4.7), because it holds rites and bonuses as well as the religion.
 * Its three tabs, each drawn by its own module:
 *
 *   - **Rites** (`ritesTab.ts`): the rites you know as tablets on a rail, your
 *     towns as tokens in a ring (a line for three towns or fewer), and the
 *     altar of the great rite among them. Hold a rite and drop it on a town or
 *     the altar. While it is open the sheet is the dark table of the approved
 *     mock-up, and the overlay says so (`data-faith-tab`).
 *   - **Bonuses** (`bonusesTab.ts`): everything your religion pays, as cards on
 *     shelves under a headline that adds up to the top bar's faith. Dealt every
 *     time the tab opens; a figure counts up only if it changed since the
 *     player last looked (ruling 4.1).
 *   - **Religion & followers** (`followersTab.ts`): the religion's name and
 *     facts, the pantheon wheel, who follows, the rival faiths pressing your
 *     towns, and the clergy.
 *
 * This module is the frame: the tabs and the bank over them, the conversation
 * each tab keeps (the Rites tab's held rite and its news, the Bonuses tab's
 * memory of what was last seen, the town the clergy is called in), and the
 * commands the page sends for it. The tab a seat last chose is remembered for
 * that seat (`faithTabFor`), as the city screen remembers its add-list tab: a
 * fact about the person at the keyboard, kept for the page's lifetime and
 * never saved.
 *
 * **No retired piece is named on this sheet**, in a sentence or in a comment.
 * `test/ui/religionScreen.test.ts` checks this file, the tab modules, their
 * shared words (`faithReading.ts`, `riteWords.ts`) and the sheet's own block in
 * `index.html`, which holds its title and hint line. A screen that explained a
 * mechanism the reducer refuses would teach a player a rule that is not true.
 *
 * The frame is `modalShell.ts`, like every parchment sheet: `hidden` is the
 * whole of the screen state, and the ×, Escape and a press on the ground arrive
 * at one `close`. Escape on the Rites tab first drops a drag or lets a held rite
 * go, and only then closes the sheet (`escapeRites`, through the shell's
 * `onKey`). The same hook gives the tab its keys: 1 to 9 hold a rite, and B
 * lights the best towns.
 *
 * Nothing on this screen is state. Every figure is a reading of the game, and
 * every change is a command the page sends: a purchase, a rename, a rite in a
 * town (`performRite`, through `controls.performRite`), or the great rite over
 * the realm (`greatRite`).
 */

import { createModalShell } from './modalShell';
import { type CardImpactSheet, cardImpactSheet } from '../sim/cardImpact';
import { cityRites, greatRiteError, riteError } from '../sim/religion';
import type { PurchasableItem, PurchaseCurrency } from '../sim/purchase';
import type { RiteId } from '../sim/religionData';
import { type GameState, playerById } from '../sim/state';
import { element } from './dom';
import { tileOwnerCityId } from '../sim/cities';
import { cityDisplayName } from './cityDisplay';
import { bankLineElement, readBank } from './bankFigure';
import { wantsMotion } from './motion';
import { createInfoCard, type InfoCard } from './infoCard';
import {
  type RiteDropTarget,
  type RitesTabDrawing,
  type RitesTabModel,
  type RitesView,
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
import { bonusFigures, bonusesTabModel, drawBonusesTab, figureChanged } from './bonusesTab';
import { drawFollowersTab, followersTabModel } from './followersTab';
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
type FaithTab = 'rites' | 'bonuses' | 'religion';

/**
 * The tabs in the order they are drawn, with their labels. Bonuses is the third
 * tab since Quiet Table's build stage 3 (the user: "lets move bonuses to the
 * third tab").
 */
export const FAITH_TABS: readonly { tab: FaithTab; label: string }[] = [
  { tab: 'rites', label: 'Rites' },
  { tab: 'religion', label: 'Religion & followers' },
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
   * Lights cells on the map. The Rites tab no longer asks for it, because the
   * tab covers the whole window; closing the sheet still clears what is lit.
   */
  onPreview?: (cells: readonly import('./mapView').CellRef[]) => void;
  /**
   * Starts a rite in a town: one `performRite` command, which the page sends
   * through `controls.performRite`. Optional, so a page without it still draws
   * the Rites tab, and a press on a town does nothing.
   */
  performRite?: (cityId: number, rite: RiteId) => void;
  /**
   * Starts the great rite over the whole realm: one `greatRite` command, with
   * no prophet (the ruling of 2026-11-26).
   * Optional for `performRite`'s reason.
   */
  sayRiteOverRealm?: (rite: RiteId) => void;
  /**
   * Opens a town's city screen. The page passes it; since the Rites tab became
   * the ring of towns (2026-11-26) no tab draws a link with it. The city panel
   * pass is to link a town's rite to this sheet (`docs/flags.md`).
   */
  openCity?: (cityId: number) => void;
  /**
   * Sends `renameReligion`. Optional, so a page with no religion verb wired
   * simply shows the name as a heading rather than as a field.
   */
  rename?: (name: string) => void;
  /** Said in the manicule line — a refusal, in the reducer's own words. */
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
    return ritesTabModel(state, seat, viewFor(seat), riteReadings.readings(state, seat, sheet ?? undefined));
  }

  /** The bank a seat holds now. */
  function bankOf(state: GameState, seat: number): number {
    return playerById(state, seat)?.faithPool ?? 0;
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
  function sendRite(cityId: number, rite: RiteId): boolean {
    const send = options.performRite;
    if (send === undefined) return false;
    const state = options.getState();
    const seat = options.getPlayerId();
    const refusal = riteError(state, seat, cityId, rite);
    if (refusal !== null) {
      refuse(refusal, cityId);
      return false;
    }
    send(cityId, rite);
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
    if (sendRite(cityId, rite)) {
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

  /** The tab, drawn from its model, with the sheet's verbs. */
  function drawRites(model: RitesTabModel): RitesTabDrawing {
    ritesDrawing?.dispose();
    const drawing = drawRitesTab(model, {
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

  // --- the Bonuses tab -----------------------------------------------------------

  /**
   * What each seat last saw on the Bonuses tab, figure by figure (`bonusFigures`):
   * the memory ruling 4.1 asks for, so a figure counts up only when it changed
   * since the player last looked. Kept for the sheet's life, and never saved.
   */
  const seenBySeat = new Map<number, Map<string, string>>();
  /**
   * True when the next paint of the Bonuses tab is an opening: the sheet has just
   * opened on it, or the player has just switched to it. Only an opening deals
   * and counts; a plain repaint moves nothing.
   */
  let bonusesOpening = false;
  /** The opening's timers and counts, stopped by the next paint and by closing. */
  let timers: number[] = [];
  let cancels: (() => void)[] = [];
  /** The hover card the Bonuses cards raise, made the first time one is needed. */
  let info: InfoCard | null = null;

  /** Stops everything an opening scheduled, and puts the hover card away. */
  function stopMotion(): void {
    for (const id of timers) window.clearTimeout(id);
    for (const cancel of cancels) cancel();
    timers = [];
    cancels = [];
    info?.hide();
  }

  /** The Bonuses tab: its model, the figures that changed, and the opening if this is one. */
  function drawBonuses(state: GameState, seat: number): HTMLElement {
    const model = bonusesTabModel(state, seat);
    const now = bonusFigures(model);
    const seen = seenBySeat.get(seat);
    const opening = bonusesOpening && wantsMotion();
    bonusesOpening = false;
    const tab = drawBonusesTab(
      model,
      {
        opening,
        counts: (key) => figureChanged(seen, key, now.get(key) ?? ''),
        later: (ms, run) => {
          timers.push(window.setTimeout(run, ms));
        },
        keep: (cancel) => {
          cancels.push(cancel);
        },
      },
      {
        hover: (anchor, build) => {
          info ??= createInfoCard({ signal: options.signal, className: 'info-card' });
          info.bind(anchor, build);
        },
      },
    );
    seenBySeat.set(seat, now);
    return tab;
  }

  // --- the Religion & followers tab -------------------------------------------------

  /** Which town the clergy is called in. A conversation, not the game. */
  let aimedCityId: number | null = null;

  /** The Religion & followers tab: its model and its drawing, with the page's verbs. */
  function drawReligion(state: GameState, seat: number, reading: ReligionReading): HTMLElement {
    const model = followersTabModel(state, seat, reading, aimedCityId);
    aimedCityId = model.clergy.cityId;
    const rename = options.rename;
    return drawFollowersTab(state, seat, model, {
      rename:
        rename === undefined
          ? undefined
          : (name) => {
              rename(name);
              draw();
            },
      refuse: (message) => options.onRefuse?.(message),
      buy: (cityId, item, currency) => {
        options.buy(cityId, item, currency);
        draw();
      },
      aim: (cityId) => {
        aimedCityId = cityId;
        draw();
      },
      toBonuses: () => {
        chooseFaithTab(seat, 'bonuses');
        bonusesOpening = true;
        draw();
      },
    });
  }

  // --- the frame: tabs, the bank, and one paint ------------------------------------

  /** The row over every tab: the three tabs, and the faith bank in the bank display's style. */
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
        if (which === 'bonuses' && faithTabFor(seat) !== 'bonuses') bonusesOpening = true;
        chooseFaithTab(seat, which);
        draw();
      });
      tabs.append(button);
    }
    head.append(tabs);
    // The Rites tab's head carries the faith, what comes in a turn and the price
    // of a rite (the approved mock-up); the other tabs keep the bank line.
    head.append(rites !== null ? ritesBankElement(rites) : bankLineElement([readBank(state, seat, 'faith')]));
    return head;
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

  /** The sheet's head: the religion's name, and its holy city and towns on one fine line. */
  function paintTitle(state: GameState, seat: number, reading: ReligionReading): void {
    const words = faithHeadWords(state, seat, reading);
    const titles = overlay.querySelector<HTMLElement>('.statecraft-head-titles');
    const title = titles?.querySelector<HTMLElement>('.statecraft-title');
    if (titles === null || titles === undefined || title === null || title === undefined) return;
    title.textContent = words.title;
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
    stopMotion();
    ritesDrawing?.dispose();
    ritesDrawing = null;
    body.replaceChildren();
    if (!playerById(state, seat)) return;
    const tab = faithTabFor(seat);
    // The Rites tab is the dark table; the stylesheet reads which tab is open here.
    overlay.dataset.faithTab = tab;
    const reading = religionReading(state, seat);
    paintTitle(state, seat, reading);
    const rites = tab === 'rites' ? ritesModel(state, seat) : null;
    body.append(drawHead(state, seat, tab, rites));
    const panel = element('div', `faith-panel is-${tab}`);
    panel.dataset.tab = tab;
    const drawing = rites === null ? null : drawRites(rites);
    if (drawing !== null) panel.append(drawing.element);
    else if (tab === 'bonuses') panel.append(drawBonuses(state, seat));
    else panel.append(drawReligion(state, seat, reading));
    body.append(panel);
    // Laid out at once for the field's size; the drawing's observer follows a resize.
    drawing?.place();
    settle(panel, tab, before);
  }

  /**
   * The frame (`modalShell.ts`). Opening forgets the last visit's held rite
   * and news, and makes the Bonuses tab's next paint an opening (`onShow`);
   * closing drops a drag, stops anything still moving and tells the page
   * (`onClose`). On the Rites tab the shell's `onKey` gives the tab its keys:
   * Escape drops a drag or lets a held rite go before the shell closes the
   * sheet, 1 to 9 hold the rite on that tablet, and B lights the best towns.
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
      bonusesOpening = true;
      fresh = true;
    },
    onClose: () => {
      drag.cancel();
      options.onPreview?.([]);
      stopMotion();
      options.onClose?.();
    },
    onKey: (event) => {
      if (faithTabFor(options.getPlayerId()) !== 'rites') return false;
      if (event.ctrlKey || event.metaKey || event.altKey) return false;
      const claim = (): true => {
        event.preventDefault();
        event.stopPropagation();
        return true;
      };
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
      stopMotion();
    },
    draw,
  });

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
    refresh: shell.refresh,
    dispose: shell.dispose,
  };
}

/**
 * **In play**: everything in force for your seat, on the dark cloth, in three
 * groups. The rulings are in `docs/flags.md`, "In play: the user's comments on
 * the fourth pass (2026-11-26)" first; the approved mock-up is layout II, the
 * desk, of `~/code/webciv-review/inplay-mock/in-play-fourth-pass.html`, with
 * the foot figure of version (b), Stripes.
 *
 * The player reads here and moves nothing (the user: "one screen where you
 * play cards, and another where you see all cards in play").
 *
 * The layout
 * ----------
 *   - **The head**: the title, the link back to the Council screen (C), the
 *     leader's crest, the totals and the close control. The totals are what
 *     everything on this screen pays each turn: the books with all of it, less
 *     the books with none of it. A press on a total (or its key, 1 to 9) sorts
 *     every group by that voice, shows it on every plate, and dims and moves
 *     last what pays none of it; a second press returns to rest.
 *   - **The line under the head**: empty at rest. With a voice pressed it says
 *     how that voice's total is made: everything in play, other sources, and
 *     your empire, from the game's own fold (`inPlayBreakdown`), so the first
 *     two add up to the third.
 *   - **Standing** at the left: wonders and empire buildings, legacies and
 *     beliefs, met commissions and charters, a quiet line between two kinds
 *     and no heading. **The council** above **Temporary** at the right: the
 *     government and its Doctrines, then the Orders that pay most; then the
 *     timed effects (one card's in several places is one pile with a count)
 *     and the open commissions. What each row shows is `inPlayShelves`.
 *   - **"More"** opens the full screen view, a tab for each kind with its
 *     count, each a grid of that kind in its frames. "← In play", Escape and
 *     the close control return. The council's "more" opens the council's tab:
 *     every "more" here does one thing, and the head's sort works there too.
 *
 * Hover or focus on a card shows its full face: its text and its whole list of
 * figures. A press on a card goes to the screen that owns it (a card to its
 * chair, a wonder to its town, a belief to the Faith sheet, a legacy to the
 * Reliquary), and the screen closes as every door out of it does.
 *
 * The figures are read once when the screen opens and again when the state
 * changes, never on a frame (`beginInPlayReading`). A late game has some
 * seventy pieces, so the totals come first and the pieces' figures fill in
 * over the next moments.
 *
 * The arrival (frames A2 and A3): a wonder finished or a belief chosen since
 * the seat last looked is first in its kind with a glow; the door's dot goes
 * when the screen closes (`InPlayArrivals`).
 */

import './inPlayScreen.css';

import { heraldryFor, heraldryMarkDataUri } from '../art/heraldryMarks';
import { seatInks } from '../art/seatInks';
import type { GreatPersonId } from '../sim/greatPeopleData';
import type { CityYieldKey } from '../sim/resourceData';
import { type GameState, playerById } from '../sim/state';
import { describeCommission, slotTypesOf } from '../sim/statecraft';
import { type ChairType, type GovernmentId, type OrderId, orderDef } from '../sim/statecraftData';
import { roundYield } from '../sim/yieldFormat';
import { COUNCIL_VOICES, type CouncilVoice } from './councilTotals';
import { element } from './dom';
import { fitGovernmentBanner, governmentBannerNode } from './governmentBanner';
import {
  type BoardKind,
  type BoardObjects,
  type InPlayLens,
  type InPlayObject,
  type InPlayTab,
  IN_PLAY_TABS,
  KIND_TAB,
  SHELF_ROWS,
  TAB_RUNS,
  TAB_WORDS,
  boardObjects,
  cardHeight,
  exactFigure,
  fullCardWidth,
  groupCount,
  inPlayShelves,
  shelfMeasures,
  shortFigure,
  sortObjects,
  tabCount,
  tabGroup,
} from './inPlayBoard';
import {
  type CardDetails,
  CARD_WORDS,
  abilityCardNode,
  charterThingName,
  deedFaceNode,
  inPlayCardNode,
  inPlayEmptyChairsNode,
  inPlayFigureNode,
  inPlayMoreNode,
  maliceCardNode,
  pileFaceNode,
  topFormNode,
  scrollFaceNode,
} from './inPlayForms';
import {
  BREAKDOWN_WORDS,
  IN_PLAY_WORDS,
  VOICE_WORDS,
  type InPlayArrivals,
  type InPlayBreakdown,
  type InPlayEntry,
  type InPlayLayout,
  type InPlayReading,
  beginInPlayReading,
  chairSources,
  continueInPlayReading,
  inPlayBreakdown,
  inPlayCount,
  inPlayLayout,
} from './inPlayPieces';
import { createModalShell } from './modalShell';
import { type OrderFaceId, dressOrderFace, fitOrderFace } from './orderFace';
import { keyMark } from './ordersLayers';
import { showPreview } from './ordersMotion';
import { type CharterSlip, type CommissionSlip, SHELF_WORDS, charterSlip, commissionSlip } from './statecraftShelf';

export interface InPlayScreen {
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  /** The state changed. Redraws if the screen is up; cheap enough to call always. */
  refresh(): void;
  dispose(): void;
}

interface InPlayScreenOptions {
  /** The full-screen overlay. Hidden with the `hidden` attribute while closed. */
  overlay: HTMLElement;
  /** The element the sheet's body is built into. */
  body: HTMLElement;
  /** The overlay's own close control: the star chart's "×" (`.tech-close`). Escape closes too. */
  closeButton: HTMLElement;
  /** The corner panel's door, for the `aria-expanded` mirror. */
  trigger?: HTMLElement | null;
  /** The other doors: the Council screen's link. */
  doors?: () => readonly (HTMLElement | null | undefined)[];
  getState: () => GameState;
  getPlayerId: () => number;
  /** What arrived since the seat last looked. Shared with the door. */
  arrivals: InPlayArrivals;
  /** The Council screen, at a card's chair when one is named. */
  openCouncil: (card: OrderId | null) => void;
  openCity: (cityId: number) => void;
  /** The Faith sheet, at a town's rites when one is named. */
  openFaith: (cityId: number | null) => void;
  openReliquary: (person: GreatPersonId | null) => void;
  openLeader: () => void;
  openLedger: (voice: CityYieldKey) => void;
  /** Called when this screen opens, so the others can close. */
  onOpen?: () => void;
  /** The seat has seen its arrivals: the door's dot goes. */
  onSeen?: () => void;
}

/** How long one turn of reading pieces may take, in milliseconds. */
const READ_SLICE_MS = 24;

/** How long a resize waits before the shelves are laid out again, in milliseconds. */
const RESIZE_WAIT_MS = 120;

/** The words of a total's press and of the line under the head. No number inside a sentence. */
const HEAD_WORDS = {
  sortBy: (voice: string, key: number) => `Sort every group by ${voice} (${key})`,
  together: 'everything in play, together',
  other: 'other sources',
  empire: 'your empire',
  otherTitle: (voice: string) => `Other sources of ${voice}`,
  otherNote: 'These do not come from the cards on this screen.',
  ledger: 'Press to open the Ledger.',
  noneYet: 'None yet',
  back: 'Back to In play',
  tabs: 'The kinds of what is in play',
} as const;

export function createInPlayScreen(options: InPlayScreenOptions): InPlayScreen {
  const { overlay, body, closeButton } = options;
  const sheetNode = overlay.querySelector<HTMLElement>('.statecraft-sheet');
  const head = overlay.querySelector<HTMLElement>('.statecraft-head');
  const titleNode = overlay.querySelector<HTMLElement>('.statecraft-title');
  sheetNode?.classList.add('inplay-sheet');
  body.classList.add('inplay-body');

  /** The voice pressed in the head, or none. Not state: what the player is looking at. */
  let lens: InPlayLens = null;
  /** The full screen view's tab, or none for the board. */
  let tab: InPlayTab | null = null;
  /** The pending turn of reading, so a close or a new draw can stop it. */
  let readTimer: ReturnType<typeof setTimeout> | null = null;
  /** The pending layout after a resize. */
  let resizeTimer: ReturnType<typeof setTimeout> | null = null;
  /** The full face shown on hover or focus. */
  let preview: HTMLElement | null = null;
  /** This draw's layout, reading and objects. */
  let layout: InPlayLayout | null = null;
  let reading: InPlayReading | null = null;
  let objects: BoardObjects | null = null;
  /** The commissions' and charters' slips, read once a draw. */
  let commissions = new Map<string, CommissionSlip>();
  let charters = new Map<string, CharterSlip>();
  /** Where each chair beyond the government's came from. */
  let chairsFrom = new Map<number, string>();
  /** The keys that arrived since the seat last looked, for this visit. */
  let fresh: ReadonlySet<string> = new Set();
  /** The sheet behind the line under the head, for the hover on "other sources". */
  let lastSheet: InPlayBreakdown | null = null;

  // --- the head ---------------------------------------------------------------

  const link = element('button', 'ip-link') as HTMLButtonElement;
  link.type = 'button';
  link.addEventListener('click', () => {
    if (tab !== null) backToBoard();
    else options.openCouncil(null);
  });
  const crest = element('button', 'ip-crest') as HTMLButtonElement;
  crest.type = 'button';
  crest.addEventListener('click', () => {
    shell.close();
    options.openLeader();
  });
  const totalsNode = element('div', 'council-totals ip-totals');
  totalsNode.setAttribute('role', 'group');
  totalsNode.setAttribute('aria-label', IN_PLAY_WORDS.totalsLabel);
  const totalCells = new Map<CouncilVoice, HTMLButtonElement>();
  COUNCIL_VOICES.forEach((voice, index) => {
    if (index === 6) totalsNode.append(element('span', 'council-totals-rule'));
    const cell = element('button', 'ip-total') as HTMLButtonElement;
    cell.type = 'button';
    cell.dataset.voice = voice;
    cell.setAttribute('aria-keyshortcuts', String(index + 1));
    cell.addEventListener('click', () => press(voice));
    totalsNode.append(cell);
    totalCells.set(voice, cell);
  });
  const headExtras: HTMLElement[] = [link, crest, totalsNode];
  if (head !== null) {
    head.querySelector('.statecraft-head-titles')?.after(link, crest);
    head.insertBefore(totalsNode, closeButton);
  }

  /** A press on a total, or its key: that voice, or back to rest. */
  function press(voice: CouncilVoice): void {
    lens = lens === voice ? null : voice;
    paint();
  }

  /** The full screen view, on a tab. */
  function openTab(next: InPlayTab): void {
    tab = next;
    paint();
    body.querySelector<HTMLElement>('.ip-tab[aria-selected="true"]')?.focus({ preventScroll: true });
  }

  /** Back from the full screen view to the board. */
  function backToBoard(): void {
    const from = tab;
    tab = null;
    paint();
    const kinds = from === null ? [] : TAB_RUNS[from].flat();
    const more = [...body.querySelectorAll<HTMLElement>('.ip-more-tile')].find((one) => kinds.includes(one.dataset.kind as BoardKind));
    (more ?? body.querySelector<HTMLElement>('.ip-run [tabindex="0"]'))?.focus({ preventScroll: true });
  }

  // The close control returns from the full screen view rather than closing.
  // Registered before the shell's own listener, so it can stop that one.
  function onCloseControl(event: Event): void {
    if (tab === null) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    backToBoard();
  }
  closeButton.addEventListener('click', onCloseControl);

  // --- reading ------------------------------------------------------------------

  /** Stops the reading in progress. */
  function stopReading(): void {
    if (readTimer !== null) clearTimeout(readTimer);
    readTimer = null;
  }

  /** Reads the next pieces, and paints once every figure is in. */
  function readOn(state: GameState, seat: number): void {
    readTimer = setTimeout(() => {
      readTimer = null;
      if (!shell.isOpen || options.getState() !== state) return;
      if (continueInPlayReading(state, seat, READ_SLICE_MS)) paint();
      else readOn(state, seat);
    }, 0);
  }

  function draw(): void {
    stopReading();
    const state = options.getState();
    const seat = options.getPlayerId();
    layout = inPlayLayout(state, seat);
    options.arrivals.note(seat, layout);
    fresh = options.arrivals.fresh(seat);
    reading = beginInPlayReading(state, seat, layout);
    commissions = new Map();
    charters = new Map();
    for (const stack of layout.stacks) {
      for (const entry of stack.entries) {
        if ((entry.kind === 'met' || entry.kind === 'open') && entry.card !== null) {
          commissions.set(entry.key, commissionSlip(state, seat, entry.card as OrderId));
        }
        if (entry.kind === 'charter' && entry.card !== null) charters.set(entry.key, charterSlip(state, seat, entry.card as OrderId));
      }
    }
    chairsFrom = chairSources(state, seat);
    paint();
    if (!reading.done) readOn(state, seat);
  }

  // --- the paint ------------------------------------------------------------------

  function paint(): void {
    hidePreview();
    if (layout === null || reading === null) return;
    const active = document.activeElement;
    const focusKey = active instanceof HTMLElement && body.contains(active) ? (active.dataset.key ?? null) : null;
    objects = boardObjects(layout, reading, (entry) => commissions.get(entry.key)?.share ?? 0);
    paintHead();
    body.replaceChildren();
    sheetNode?.toggleAttribute('data-lens', lens !== null);
    if (tab !== null) body.append(tabsNode());
    body.append(lensLine());
    const cloth = element('div', tab === null ? 'ip-cloth' : 'ip-cloth is-all');
    cloth.append(tab === null ? boardNode(objects) : fullNode(objects, tab));
    body.append(cloth);
    for (const nav of body.querySelectorAll<HTMLElement>('[data-nav]')) {
      const first = nav.querySelector<HTMLElement>('.ip-card, .ip-more-tile, .ip-chairs-tile');
      if (first !== null) first.tabIndex = 0;
    }
    fitNames(body);
    if (focusKey !== null) {
      const again = body.querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`);
      if (again !== null) {
        for (const other of again.closest('[data-nav]')?.querySelectorAll<HTMLElement>('[tabindex="0"]') ?? []) other.tabIndex = -1;
        again.tabIndex = 0;
        again.focus({ preventScroll: true });
      }
    }
  }

  function paintHead(): void {
    if (reading === null || layout === null) return;
    if (titleNode !== null) titleNode.textContent = tab === null ? IN_PLAY_WORDS.title : IN_PLAY_WORDS.groups[tabGroup(tab)];
    link.replaceChildren();
    if (tab === null) link.append(element('span', undefined, `← ${IN_PLAY_WORDS.toCouncil}`), keyMark('C'));
    else link.append(element('span', undefined, `← ${IN_PLAY_WORDS.toInPlay}`), keyMark('Esc'));
    link.setAttribute('aria-label', tab === null ? IN_PLAY_WORDS.toCouncil : HEAD_WORDS.back);
    paintCrest(layout);
    COUNCIL_VOICES.forEach((voice, index) => {
      const cell = totalCells.get(voice)!;
      cell.replaceChildren(inPlayFigureNode(voice, roundYield(reading!.total[voice]), true, 'ip-yf ip-total-fig'));
      cell.setAttribute('aria-pressed', String(lens === voice));
      cell.title = HEAD_WORDS.sortBy(VOICE_WORDS[voice], index + 1);
    });
  }

  /** The leader's crest in the head: the pennant with the seat's charge and the name. Its abilities show on hover. */
  function paintCrest(layout: InPlayLayout): void {
    crest.hidden = layout.leader === null;
    if (layout.leader === null) return;
    const seat = options.getPlayerId();
    const player = playerById(options.getState(), seat);
    const pennant = element('span', 'ip-pennant');
    pennant.style.setProperty('--pennant', seatInks(player).primary);
    const charge = element('i', 'ip-charge');
    charge.style.setProperty('--charge', `url("${heraldryMarkDataUri(heraldryFor(seat, player?.charge, player?.leader), '#000')}")`);
    pennant.append(charge);
    pennant.setAttribute('aria-hidden', 'true');
    crest.replaceChildren(pennant, element('span', 'ip-crest-name', layout.leader));
    crest.dataset.crest = 'true';
    crest.setAttribute('aria-label', [layout.leader, ...layout.crest.map((entry) => entry.name)].join('. '));
  }

  /** The line under the head: empty at rest; with a voice pressed, how its total is made. */
  function lensLine(): HTMLElement {
    const line = element('div', 'ip-lens');
    line.setAttribute('aria-live', 'polite');
    if (lens === null || layout === null || reading === null) return line;
    const sheet = inPlayBreakdown(options.getState(), options.getPlayerId(), layout, reading, lens);
    line.append(element('b', 'ip-lens-voice', capital(VOICE_WORDS[lens])));
    const part = (words: string, amount: number): HTMLElement => {
      const span = element('span', 'ip-lens-part');
      span.append(`${words} `, inPlayFigureNode(lens!, amount, true));
      return span;
    };
    const other = element('button', 'ip-lens-part ip-lens-other') as HTMLButtonElement;
    other.type = 'button';
    other.dataset.other = 'true';
    other.append(`${HEAD_WORDS.other} `, inPlayFigureNode(lens, sheet.other, true));
    const voice = lens;
    other.addEventListener('click', () => {
      if (voice === 'happiness' || voice === 'authority' || voice === 'renown') return;
      shell.close();
      options.openLedger(voice as CityYieldKey);
    });
    lastSheet = sheet;
    line.append(part(HEAD_WORDS.together, sheet.together), element('i', 'ip-lens-sep'), other, element('i', 'ip-lens-sep'), part(HEAD_WORDS.empire, sheet.empire));
    return line;
  }
  // --- the board ------------------------------------------------------------------

  function boardNode(objects: BoardObjects): HTMLElement {
    const counts = {} as Record<BoardKind, number>;
    for (const kind of Object.keys(objects) as BoardKind[]) counts[kind] = objects[kind].length;
    const width = body.clientWidth > 0 ? body.clientWidth : window.innerWidth - 48;
    const shelves = inPlayShelves(width, window.innerWidth, counts, layout?.emptyChairs.length ?? 0);
    const board = element('div', shelves.measures.large ? 'ip-board is-large' : 'ip-board');
    board.style.setProperty('--ip-right', `${shelves.rightWidth}px`);
    board.style.setProperty('--ip-gap', `${shelves.measures.gap}px`);
    board.style.setProperty('--ip-column-gap', `${shelves.measures.columnGap}px`);
    board.style.setProperty('--ip-more', `${shelves.measures.more}px`);
    const right = element('div', 'ip-right');
    for (const group of ['standing', 'council', 'temporary'] as const) {
      const section = element('section', 'ip-group');
      section.dataset.group = group;
      section.setAttribute('aria-label', IN_PLAY_WORDS.groups[group]);
      section.append(groupName(group, groupCount(objects, group)));
      let rows = 0;
      for (const row of SHELF_ROWS[group]) {
        const kinds = row.kinds.filter((kind) => objects[kind].length > 0 || (kind === 'order' && (layout?.emptyChairs.length ?? 0) > 0));
        if (kinds.length === 0) continue;
        const node = element('div', 'ip-row');
        node.dataset.row = row.kinds[0]!;
        kinds.forEach((kind, index) => {
          if (index > 0 && row.parted) node.append(sepNode());
          node.append(runNode(kind, sortObjects(objects[kind], lens, fresh), shelves.shown[kind], shelves.measures.card[kind]));
        });
        section.append(node);
        rows += 1;
      }
      if (rows === 0) section.append(element('p', 'ip-empty', HEAD_WORDS.noneYet));
      if (group === 'standing') board.append(section);
      else right.append(section);
    }
    board.append(right);
    return board;
  }

  /** A group's name and its count, and nothing more. */
  function groupName(group: 'standing' | 'council' | 'temporary', count: number): HTMLElement {
    const name = element('h3', 'ip-group-name');
    name.append(element('span', undefined, IN_PLAY_WORDS.groups[group]), element('span', 'ip-group-count', String(count)));
    return name;
  }

  function sepNode(): HTMLElement {
    const sep = element('i', 'ip-sep');
    sep.setAttribute('aria-hidden', 'true');
    return sep;
  }

  /** One run: the top few of one kind in their frames, then "more" with the count of the rest. */
  function runNode(kind: BoardKind, list: readonly InPlayObject[], shown: number, width: number): HTMLElement {
    const run = element('div', 'ip-run');
    run.dataset.kind = kind;
    run.dataset.nav = 'true';
    run.setAttribute('role', 'list');
    run.setAttribute('aria-label', kindWords(kind));
    for (const object of list.slice(0, shown)) run.append(cardNode(object, width));
    if (list.length > shown) {
      const more = inPlayMoreNode(list.length - shown, kindWords(kind).toLowerCase());
      more.dataset.kind = kind;
      more.addEventListener('click', () => openTab(KIND_TAB[kind]));
      run.append(more);
    }
    if (kind === 'order' && layout !== null && layout.emptyChairs.length > 0) {
      const sources = layout.emptyChairs.flatMap((chair) => {
        const from = chair.chair === undefined ? undefined : chairsFrom.get(chair.chair);
        return from === undefined ? [] : [from];
      });
      run.append(inPlayEmptyChairsNode(layout.emptyChairs.length, sources));
    }
    return run;
  }

  /** A kind's name, for a run's label and a "more" tile. */
  function kindWords(kind: BoardKind): string {
    if (kind === 'government') return IN_PLAY_WORDS.government;
    if (kind === 'doctrine') return `${IN_PLAY_WORDS.doctrine}s`;
    return IN_PLAY_WORDS.stacks[kind];
  }

  /** What a card needs beside its object: its small line, its idle words, an open commission's goal, its chair's source. */
  function detailsOf(object: InPlayObject): CardDetails {
    const entry = object.entry;
    if (entry.kind === 'met') {
      const lasting = entry.piece !== null;
      const reward = orderDef(entry.card as OrderId).commission?.reward ?? [];
      const kept = reward.some((one) => (one.wildcardChairs ?? 0) > 0 || one.building !== undefined || one.markTown === true);
      return {
        note: { words: CARD_WORDS.metOnTurn, ...(entry.metTurn === undefined ? {} : { figure: String(entry.metTurn) }) },
        idle: lasting ? CARD_WORDS.nothingYet : kept ? CARD_WORDS.kept : CARD_WORDS.paidOnce,
      };
    }
    if (entry.kind === 'open') {
      const slip = commissions.get(entry.key);
      const part = slip?.parts.find((one) => one.have < one.need) ?? slip?.parts[0];
      return {
        goal: {
          words: part?.label ?? '',
          count: part === undefined ? '' : `${shortFigure(Math.floor(Math.max(0, part.have)))} / ${shortFigure(part.need)}`,
          share: slip?.share ?? 0,
        },
      };
    }
    if (entry.kind === 'charter') {
      const slip = charters.get(entry.key);
      const standing = slip?.standing ?? null;
      let idle: string = CARD_WORDS.nothingYet;
      // A technology not yet researched says where its research stands, in a word or two.
      if (slip?.kind === 'technology' && standing !== null && !standing.done) {
        idle = standing.words === SHELF_WORDS.researching ? CARD_WORDS.researching : standing.words === SHELF_WORDS.setAside ? CARD_WORDS.setAside : CARD_WORDS.notYet;
      }
      if (slip?.kind === 'improvement' || slip?.kind === 'unit' || slip?.kind === 'rite') idle = CARD_WORDS.kept;
      return { note: { words: CARD_WORDS.opens(charterThingName(entry.card as OrderId)) }, idle };
    }
    if (entry.form === 'order' && entry.chair !== undefined) {
      // A card whose whole effect is a timed bonus says so on hover and to a
      // reader (`entry.waiting`); its plate stays an empty rule.
      const from = chairsFrom.get(entry.chair);
      return from === undefined ? {} : { chairFrom: from };
    }
    return {};
  }

  /** One card, in its own frame, wired to its door. */
  function cardNode(object: InPlayObject, width: number): HTMLElement {
    const card = inPlayCardNode(object, lens, detailsOf(object), { width, fresh: fresh.has(object.key) });
    // A commission's and a charter's frame wear the ink of the Order it is.
    const ink = commissions.get(object.key)?.ink ?? charters.get(object.key)?.ink;
    if (ink !== undefined) card.dataset.typeInk = ink;
    if (object.entry.link !== null) {
      card.addEventListener('click', () => follow(object.entry));
      card.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        follow(object.entry);
      });
    }
    return card;
  }

  // --- the full screen view -----------------------------------------------------------

  function tabsNode(): HTMLElement {
    const bar = element('div', 'ip-tabs');
    bar.setAttribute('role', 'tablist');
    bar.setAttribute('aria-label', HEAD_WORDS.tabs);
    for (const one of IN_PLAY_TABS) {
      const button = element('button', 'ip-tab') as HTMLButtonElement;
      button.type = 'button';
      button.dataset.tab = one;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', String(one === tab));
      button.tabIndex = one === tab ? 0 : -1;
      button.append(element('span', undefined, TAB_WORDS[one]), element('i', 'ip-tab-count', String(objects === null ? 0 : tabCount(objects, one))));
      button.addEventListener('click', () => openTab(one));
      bar.append(button);
    }
    return bar;
  }

  function fullNode(objects: BoardObjects, which: InPlayTab): HTMLElement {
    const large = shelfMeasures(window.innerWidth).large;
    const width = (kind: BoardKind): number => fullCardWidth(kind, window.innerWidth);
    const all = element('div', large ? 'ip-all is-large' : 'ip-all');
    all.dataset.tab = which;
    let any = false;
    TAB_RUNS[which].forEach((kinds, index) => {
      const list = kinds.flatMap((kind) => sortObjects(objects[kind], lens, fresh));
      const withChairs = kinds.includes('order') && layout !== null && layout.emptyChairs.length > 0;
      if (list.length === 0 && !withChairs) return;
      if (index > 0 && any) {
        const sep = element('i', 'ip-all-sep');
        sep.setAttribute('aria-hidden', 'true');
        all.append(sep);
      }
      any = true;
      const grid = element('div', 'ip-grid');
      grid.dataset.nav = 'true';
      grid.dataset.kind = kinds[0]!;
      grid.style.setProperty('--ip-col-w', `${width(kinds[0]!)}px`);
      grid.setAttribute('role', 'list');
      grid.setAttribute('aria-label', kinds.map(kindWords).join(', '));
      for (const object of list) grid.append(cardNode(object, width(object.kind)));
      if (withChairs) {
        for (const chair of layout!.emptyChairs) {
          const from = chair.chair === undefined ? undefined : chairsFrom.get(chair.chair);
          const tile = inPlayEmptyChairsNode(1, from === undefined ? [] : [from], true);
          tile.style.setProperty('--ip-card-w', `${width('order')}px`);
          tile.style.setProperty('--ip-card-h', `${cardHeight('order', width('order'))}px`);
          grid.append(tile);
        }
      }
      all.append(grid);
    });
    if (!any) all.append(element('p', 'ip-empty', HEAD_WORDS.noneYet));
    return all;
  }

  /** Goes where a piece leads. The screen closes, as every door out of it does. */
  function follow(entry: InPlayEntry): void {
    const link = entry.link;
    if (link === null) return;
    shell.close();
    switch (link.kind) {
      case 'council':
        options.openCouncil(link.card);
        return;
      case 'city':
        options.openCity(link.cityId);
        return;
      case 'faith':
        options.openFaith(link.cityId);
        return;
      case 'reliquary':
        options.openReliquary(link.person);
        return;
      case 'leader':
        options.openLeader();
        return;
    }
  }

  // --- the full face on hover or focus -------------------------------------------------

  function hidePreview(): void {
    preview?.remove();
    preview = null;
  }

  /** The object a card stands for, by its key. */
  function objectOf(key: string): InPlayObject | null {
    if (objects === null) return null;
    for (const kind of Object.keys(objects) as BoardKind[]) {
      const found = objects[kind].find((object) => object.key === key);
      if (found !== undefined) return found;
    }
    return null;
  }

  /** The full face of one object: its own form with its text and its whole list. */
  function faceOf(object: InPlayObject): HTMLElement {
    const entry = object.entry;
    const plate = reading?.plates.get(entry.key);
    const pays = plate === undefined || plate.length === 0 ? undefined : plate;
    if (object.members.length > 1) return pileFaceNode(object, (member) => reading?.plates.get(member.key), lens);
    if (entry.form === 'government' && entry.card !== null) {
      // The government lifts its banner, larger than the card holds it, as on the Council.
      const face = governmentBannerNode(entry.card as GovernmentId, {
        form: 'seat',
        layout: governmentChairs(),
        plate: pays === undefined ? null : { kind: 'pays', figures: pays },
        inControl: true,
      }).banner;
      face.classList.add('is-lifted');
      return face;
    }
    if ((entry.form === 'order' || entry.form === 'doctrine') && entry.card !== null) {
      const holder = element('div', 'ip-order-face');
      const face = element('article');
      const state: Parameters<typeof dressOrderFace>[2] = pays === undefined ? { where: 'played' } : { where: 'played', plate: { kind: 'pays', figures: pays } };
      dressOrderFace(face, entry.card as OrderFaceId, state);
      holder.append(face);
      const from = entry.chair === undefined ? undefined : chairsFrom.get(entry.chair);
      if (entry.waiting !== undefined) holder.append(element('p', 'ip-face-note', entry.waiting));
      if (from !== undefined) holder.append(element('p', 'ip-face-note', CARD_WORDS.chairFrom(from)));
      return holder;
    }
    if (entry.form === 'malice') return maliceCardNode(entry, plate);
    if (entry.kind === 'met' || entry.kind === 'open') {
      const slip = commissions.get(entry.key);
      const spec = orderDef(entry.card as OrderId).commission;
      const goalText = spec === undefined ? '' : describeCommission(spec)[0]?.text ?? '';
      const goal = goalText.replace(/^Goal:\s*/, '').split('. Reward: ')[0] ?? '';
      const part = slip?.parts.find((one) => one.have < one.need) ?? slip?.parts[0];
      const met = entry.kind === 'met';
      const scroll = scrollFaceNode(object, {
        goal: capital(goal.endsWith('.') ? goal : `${goal}.`),
        reward: slip?.reward ?? '',
        met,
        foot: met ? `${CARD_WORDS.metOnTurn} ${entry.metTurn ?? ''}`.trim() : (part?.label ?? ''),
        figure: met ? '' : part === undefined ? '' : `${exactFigure(Math.floor(Math.max(0, part.have)))} / ${exactFigure(part.need)}`,
        share: slip?.share ?? 0,
        pays: met && entry.piece !== null ? object.pays : null,
      });
      if (slip !== undefined) scroll.dataset.typeInk = slip.ink;
      return scroll;
    }
    if (entry.kind === 'charter') {
      const slip = charters.get(entry.key);
      const deed = deedFaceNode(object, {
        opens: slip?.opens ?? '',
        standing: slip?.kind === 'technology' ? (slip.standing?.words ?? null) : null,
        clauses: slip?.clauses ?? [],
      });
      if (slip !== undefined) deed.dataset.typeInk = slip.ink;
      return deed;
    }
    return topFormNode(entry, plate, { text: true });
  }

  /** The chairs the seat's government lays out now, for its banner. Left out when the seat has no council. */
  function governmentChairs(): readonly ChairType[] | undefined {
    const sc = playerById(options.getState(), options.getPlayerId())?.statecraft;
    return sc === undefined ? undefined : slotTypesOf(sc);
  }

  /** The hover over "other sources": its rows, from the game's own fold. */
  function otherFace(): HTMLElement | null {
    if (lastSheet === null) return null;
    const card = element('div', 'ip-sum-face');
    card.append(element('b', 'ip-sum-title', HEAD_WORDS.otherTitle(VOICE_WORDS[lastSheet.voice])));
    for (const section of lastSheet.sections) {
      if (section.heading === BREAKDOWN_WORDS.inPlay || section.heading === BREAKDOWN_WORDS.byFamily) continue;
      for (const row of section.rows) {
        const line = element('div', 'ip-sum-row');
        line.append(element('span', undefined, row.label), inPlayFigureNode(lastSheet.voice, row.amount, true));
        card.append(line);
      }
    }
    const note: string[] = [HEAD_WORDS.otherNote];
    if (lastSheet.voice !== 'happiness' && lastSheet.voice !== 'authority' && lastSheet.voice !== 'renown') note.push(HEAD_WORDS.ledger);
    card.append(element('p', undefined, note.join(' ')));
    return card;
  }

  /** The crest's hover: each of the leader's abilities with its text and its figure. */
  function crestFace(): HTMLElement | null {
    if (layout === null || layout.crest.length === 0) return null;
    const holder = element('div', 'ip-crest-face');
    for (const entry of layout.crest) holder.append(abilityCardNode(entry, reading?.plates.get(entry.key)));
    return holder;
  }

  const PREVIEWED = '.ip-card[data-key], .ip-lens-other, .ip-crest';

  function onPreviewEnter(event: Event): void {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>(PREVIEWED) : null;
    if (target === null || sheetNode === null || !sheetNode.contains(target)) return;
    if (preview !== null && preview.dataset.for === (target.dataset.key ?? target.className)) return;
    hidePreview();
    let face: HTMLElement | null;
    let place: 'beside' | 'below' = 'beside';
    if (target.classList.contains('ip-lens-other')) {
      face = otherFace();
      place = 'below';
    } else if (target.classList.contains('ip-crest')) {
      face = crestFace();
      place = 'below';
    } else {
      const object = objectOf(target.dataset.key!);
      face = object === null ? null : faceOf(object);
    }
    if (face === null) return;
    face.classList.add('ip-preview-piece');
    preview = showPreview(sheetNode, target.getBoundingClientRect(), face, place);
    preview.classList.add('ip-preview');
    preview.dataset.for = target.dataset.key ?? target.className;
    for (const card of preview.querySelectorAll<HTMLElement>('.order-face')) fitOrderFace(card);
    for (const banner of preview.querySelectorAll<HTMLElement>('.gov-banner')) fitGovernmentBanner(banner);
  }

  function onPreviewLeave(event: Event): void {
    const target = event.target instanceof Element ? event.target.closest(PREVIEWED) : null;
    if (target === null) return;
    const related = (event as PointerEvent | FocusEvent).relatedTarget;
    if (related instanceof Node && target.contains(related)) return;
    hidePreview();
  }

  sheetNode?.addEventListener('pointerover', onPreviewEnter);
  sheetNode?.addEventListener('pointerout', onPreviewLeave);
  sheetNode?.addEventListener('focusin', onPreviewEnter);
  sheetNode?.addEventListener('focusout', onPreviewLeave);

  // --- the keyboard -----------------------------------------------------------------

  /** The arrows move between the cards of a run, and up and down between runs; between tabs on the tab bar. */
  function onArrows(event: KeyboardEvent): boolean {
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target === null) return false;
    const tabNode = target.closest<HTMLElement>('.ip-tab');
    if (tabNode !== null && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
      const index = IN_PLAY_TABS.indexOf(tabNode.dataset.tab as InPlayTab);
      const next = IN_PLAY_TABS[(index + (event.key === 'ArrowRight' ? 1 : IN_PLAY_TABS.length - 1)) % IN_PLAY_TABS.length]!;
      openTab(next);
      return true;
    }
    const nav = target.closest<HTMLElement>('[data-nav]');
    if (nav === null) return false;
    const hot = [...nav.querySelectorAll<HTMLElement>('.ip-card, .ip-more-tile, .ip-chairs-tile')];
    const at = hot.indexOf(target);
    if (at < 0) return false;
    let next: HTMLElement | undefined;
    if (event.key === 'ArrowRight') next = hot[at + 1];
    else if (event.key === 'ArrowLeft') next = hot[at - 1];
    else if (event.key === 'Home') next = hot[0];
    else if (event.key === 'End') next = hot[hot.length - 1];
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const down = event.key === 'ArrowDown';
      // In a grid, a row down is the card under this one; on the board, the next run.
      const columns = hot.filter((one) => one.offsetTop === hot[0]!.offsetTop).length;
      if (nav.classList.contains('ip-grid') && columns > 0 && hot[at + (down ? columns : -columns)] !== undefined) {
        next = hot[at + (down ? columns : -columns)];
      } else {
        const runs = [...body.querySelectorAll<HTMLElement>('[data-nav]')];
        const other = runs[runs.indexOf(nav) + (down ? 1 : -1)];
        const targets = other === undefined ? [] : [...other.querySelectorAll<HTMLElement>('.ip-card, .ip-more-tile, .ip-chairs-tile')];
        next = targets[Math.min(at, targets.length - 1)];
      }
    } else return false;
    if (next === undefined) return true;
    target.tabIndex = -1;
    for (const one of next.closest('[data-nav]')?.querySelectorAll<HTMLElement>('[tabindex="0"]') ?? []) one.tabIndex = -1;
    next.tabIndex = 0;
    next.focus();
    return true;
  }

  /**
   * Escape returns from the full screen view, then clears a pressed voice,
   * then closes. C goes to the Council and I closes, as before; 1 to 9 press
   * the totals.
   */
  function onKey(event: KeyboardEvent): boolean {
    if (event.ctrlKey || event.metaKey || event.altKey) return false;
    const claim = (): boolean => {
      event.preventDefault();
      event.stopPropagation();
      return true;
    };
    if (event.key === 'Escape') {
      if (tab !== null) {
        backToBoard();
        return claim();
      }
      if (lens !== null) {
        lens = null;
        paint();
        return claim();
      }
      return false;
    }
    const target = event.target;
    if (target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return false;
    if (onArrows(event)) return claim();
    if (event.key === 'c' || event.key === 'C') {
      claim();
      shell.close();
      options.openCouncil(null);
      return true;
    }
    if (event.key === 'i' || event.key === 'I') {
      claim();
      shell.close();
      return true;
    }
    const digit = Number.parseInt(event.key, 10);
    if (Number.isInteger(digit) && digit >= 1 && digit <= COUNCIL_VOICES.length) {
      press(COUNCIL_VOICES[digit - 1]!);
      return claim();
    }
    return false;
  }

  /** A new window size lays the shelves out again, once the resize has settled. */
  function onResize(): void {
    if (resizeTimer !== null) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      if (shell.isOpen) paint();
    }, RESIZE_WAIT_MS);
  }
  window.addEventListener('resize', onResize);

  const shell = createModalShell({
    overlay,
    body,
    closeButton,
    trigger: options.trigger ?? null,
    ...(options.doors === undefined ? {} : { doors: options.doors }),
    onOpen: () => options.onOpen?.(),
    onShow: () => {
      lens = null;
      tab = null;
    },
    draw,
    onKey,
    onClose: () => {
      stopReading();
      hidePreview();
      lens = null;
      tab = null;
      if (titleNode !== null) titleNode.textContent = IN_PLAY_WORDS.title;
      // The arrivals have been seen: the glow and the door's dot go.
      options.arrivals.seen(options.getPlayerId());
      fresh = new Set();
      options.onSeen?.();
    },
    onDispose: () => {
      stopReading();
      hidePreview();
      if (resizeTimer !== null) clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      closeButton.removeEventListener('click', onCloseControl);
      sheetNode?.removeEventListener('pointerover', onPreviewEnter);
      sheetNode?.removeEventListener('pointerout', onPreviewLeave);
      sheetNode?.removeEventListener('focusin', onPreviewEnter);
      sheetNode?.removeEventListener('focusout', onPreviewLeave);
      for (const node of headExtras) node.remove();
    },
  });

  return {
    get isOpen(): boolean {
      return shell.isOpen;
    },
    open: shell.open,
    close: shell.close,
    toggle: shell.toggle,
    refresh: shell.refresh,
    dispose: shell.dispose,
  };
}

/**
 * **Fits each card's name to its card**, once the board is on the page: a
 * name with a word wider than the card is set one step smaller, and a word
 * that is still too wide breaks. A layout read on each paint, never on a frame.
 */
function fitNames(root: HTMLElement): void {
  for (const name of root.querySelectorAll<HTMLElement>('.ip-card-name, .ip-band')) {
    const words = name.firstElementChild as HTMLElement | null;
    if (words === null || words.scrollWidth <= words.clientWidth + 1) continue;
    name.classList.add('is-tight');
    if (words.scrollWidth > words.clientWidth + 1) name.classList.add('is-broken');
  }
}

/** A sentence's first letter in capitals. */
function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** How many pieces the door counts, for the corner panel and the Council screen's link. */
export function inPlayDoorCount(state: GameState, seat: number): number {
  return inPlayCount(inPlayLayout(state, seat));
}

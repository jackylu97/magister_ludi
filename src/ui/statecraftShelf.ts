/**
 * **The three tabs over the hand, and the slips on two shelves** (ruled
 * 2026-11-25, `docs/flags.md`, "Statecraft screen: charters and commissions in
 * tabs"; the approved mock-up is option A of
 * `~/code/webciv-review/quest-mock/quest-list-mockups.html`).
 *
 * A commission and a charter never sit in a chair. The reducer refuses both
 * (`neverSeatedError`), a commission counts toward its goal from the draft,
 * and a charter opens what it names on the pick. So they leave the fan, and
 * the band over the hand has three tabs:
 *
 *   - **Orders**: the fan as before, with only the cards a chair can take
 *     (`commissionCollection`'s `seatable`, less the seated ones).
 *   - **Commissions**: one slip for each commission held, open ones first,
 *     then the met ones. A slip shows the goal's measure, "have / need" and a
 *     thin bar, and the reward.
 *   - **Charters**: one slip for each charter held. A slip shows what the
 *     charter opens and its kind, its state (researched or not, for a
 *     technology), and what its building or technology pays now
 *     (`explainCharterPays`). The user, 2026-11-25: "charters should just show
 *     the bonus that their technology or buildings produce, no need to show
 *     how many cities have built a building".
 *
 * A slip is read, not played, so it is an `article` and never a button, and
 * no drag starts on it (`onPressStart` in `statecraftScreen.ts` starts one
 * only on a fan card or a chair).
 *
 * **New.** A commission or charter that this seat has not yet seen in its tab
 * puts a dot on the tab, and its slip has a red edge and the word "New" for
 * the rest of the visit in which the tab was opened. What has been seen is
 * interface memory only (`createSeenRecord`): it is not in `GameState` and
 * not in a save. A new game, or a reload, starts a new record, and the first
 * look at a game takes every card held then as seen.
 *
 * The readings here are pure (no DOM), so the suite can test them. The
 * builders at the foot draw them; every sentence that names a thing is a
 * descriptor and goes through `setDescriptorText`.
 */

import { commissionCollection } from '../sim/commissions';
import { ownedTiles } from '../sim/cities';
import { explainCharterPays, foldCharterPays } from '../sim/ledgerFold';
import { roundYield } from '../sim/yieldFormat';
import { riteAbility, riteDef } from '../sim/religionData';
import { type GameState, bankedTowardTech, citiesOf, playerById, realPlayers } from '../sim/state';
import {
  type CardClause,
  type PlayerStatecraft,
  commissionFulfilledTurn,
  commissionRewardText,
  describeCard,
  describeCommission,
  markBuildingKinds,
  ref,
  stripRefs,
} from '../sim/statecraft';
import { type OrderId, charterImprovements, orderDef } from '../sim/statecraftData';
import { buildingDef } from '../sim/buildingData';
import { improvementDef } from '../sim/improvementData';
import { hasAbility, isUnlocked } from '../sim/tech';
import { techDef } from '../sim/techData';
import { unitDef } from '../sim/unitData';
import { commissionCounters } from './commissionGoal';
import { chipName } from './commissionRail';
import { orderSuitFace } from './deckBadges';
import { element } from './dom';
import { COUNCIL_VOICES } from './councilTotals';
import { type GoalCounter, counterFigure, counterShare } from './goalCounter';
import { setDescriptorText } from './keywords';
import { type PlateFigure, plateFigureNode } from './orderFace';
import { researchProgress } from './researchProgress';
import type { InkId } from './suitFace';
import { techCostFor } from './techPrice';

// --- the tabs ------------------------------------------------------------------

/** The three tabs over the hand, in the band's order. */
export type HandTab = 'orders' | 'commissions' | 'charters';

export const HAND_TABS: readonly HandTab[] = ['orders', 'commissions', 'charters'];

/** Every sentence the tabs and the slips write, in one table. */
export const SHELF_WORDS = {
  tab: { orders: 'Orders', commissions: 'Commissions', charters: 'Charters' } as Readonly<Record<HandTab, string>>,
  tabsLabel: 'What you hold',
  /** A tab's name for a screen reader: its name, its count, and whether it holds something new. */
  tabLabel: (name: string, count: number, fresh: boolean) => `${name}, ${count}${fresh ? ', with something new' : ''}`,
  newTitle: 'Something new since you last opened this tab',
  /** The hint in the band while a shelf is open. */
  hint: {
    commissions: 'Commissions need no chair. Each one counts toward its goal from the moment you draft it.',
    charters: 'Charters need no chair. Each one opens what it names from the moment you draft it.',
  },
  noCommissions: 'You hold no commissions yet. A draft can deal one.',
  noCharters: 'You hold no charters yet. A draft can deal one.',
  isNew: 'New',
  met: 'met',
  reward: 'Reward:',
  rewardKept: 'Reward kept:',
  /** "Opens Astronomy, a technology." */
  opens: (what: string, kind: string) => `Opens ${what}, ${kind}`,
  kind: {
    technology: 'a technology',
    building: 'a building',
    improvement: 'an improvement',
    improvements: 'improvements',
    unit: 'a unit',
    rite: 'a rite',
    rites: 'rites',
  },
  researched: 'Researched',
  researching: 'Being researched',
  setAside: 'Set aside',
  notResearched: 'Not researched yet',
  paysNow: 'Pays now',
  paysNothingYet: 'Pays nothing yet',
  townsWithOne: 'towns with one',
  noneBuilt: 'none built yet',
  everyTown: 'In every town',
  noTowns: 'No towns yet',
  inArmy: 'in your army',
  notAvailable: 'Not available yet',
  riteOpen: 'Your towns can hold it',
  riteClosed: 'Not open yet',
} as const;

/** The tab a card belongs in: a commission's, a charter's, or the hand of Orders. */
export function shelfTabOf(id: OrderId): HandTab {
  const def = orderDef(id);
  if (def.commission !== undefined) return 'commissions';
  if (def.charter !== undefined) return 'charters';
  return 'orders';
}

/** What each tab holds, each list in its own order. */
export interface HandSplit {
  /** The Orders a chair can take that sit in none, in collection order. */
  orders: OrderId[];
  /** Every commission held: the open ones, then the met ones, each in collection order. */
  commissions: OrderId[];
  /** Every charter held, in collection order. */
  charters: OrderId[];
}

/**
 * **The split of a seat's collection** over the three tabs, from the sim's
 * own grouping (`commissionCollection`). A Boon is in none: it paid on the
 * draft and takes no chair, so it lives in the binder only. `seated` is the
 * staged arrangement's cards, so a card played this visit leaves the hand.
 */
export function handSplit(sc: PlayerStatecraft, seated: ReadonlySet<OrderId>): HandSplit {
  const { seatable, charters, open, fulfilled } = commissionCollection(sc);
  return {
    orders: seatable.filter((id) => !seated.has(id)),
    commissions: [...open, ...fulfilled],
    charters,
  };
}

// --- what has been seen ------------------------------------------------------

/**
 * **Which commissions and charters each seat has seen in their tab.**
 * Interface memory only: never in `GameState`, never in a save.
 */
export interface SeenRecord {
  /**
   * Looks at the game. The first look at a game, and the first look after a
   * load or a new game, takes every commission and charter each seat holds
   * then as seen, so only a card drafted after it is new.
   */
  sync(state: GameState): void;
  /** The cards among `ids` that this seat has not yet seen in their tab. */
  unseen(seat: number, ids: readonly OrderId[]): OrderId[];
  /** Notes that this seat has now seen these cards. */
  see(seat: number, ids: readonly OrderId[]): void;
}

export function createSeenRecord(): SeenRecord {
  /** The game the record belongs to. The state is changed in place, so a new object is a new game. */
  let game: GameState | null = null;
  // A map is safe here: this decides a red mark on the screen and no outcome.
  let seen = new Map<number, Set<OrderId>>();

  function baseline(state: GameState): void {
    for (const player of realPlayers(state)) {
      if (seen.has(player.id)) continue;
      seen.set(player.id, new Set(player.statecraft.orders.filter((id) => shelfTabOf(id) !== 'orders')));
    }
  }

  return {
    sync(state: GameState): void {
      if (state !== game) {
        game = state;
        seen = new Map();
      }
      baseline(state);
    },
    unseen(seat: number, ids: readonly OrderId[]): OrderId[] {
      const held = seen.get(seat);
      if (held === undefined) return [];
      return ids.filter((id) => !held.has(id));
    },
    see(seat: number, ids: readonly OrderId[]): void {
      const held = seen.get(seat);
      if (held === undefined) return;
      for (const id of ids) held.add(id);
    },
  };
}

// --- a commission's slip -------------------------------------------------------

/** One commission's slip, as plain data. */
export interface CommissionSlip {
  id: OrderId;
  /** The card's name without a leading "Commission:", which the tab already says. */
  name: string;
  ink: InkId;
  /** The goal was met and the reward paid (`commissionFulfilledTurn`). */
  met: boolean;
  /** One counter for each part of the goal: the measure in words, and have against need. */
  parts: GoalCounter[];
  /** How far along, from 0 to 1: the mean of the parts, or full once met. */
  share: number;
  /** The reward in the describers' words, with keyword marks. */
  reward: string;
  /** The goal and the reward as one plain sentence, for the slip's title. */
  whole: string;
}

/** A commission's slip for this seat, read off the sim's own progress and the describers' words. */
export function commissionSlip(state: GameState, seat: number, id: OrderId): CommissionSlip {
  const sc = playerById(state, seat)?.statecraft;
  const met = sc !== undefined && commissionFulfilledTurn(sc, id) !== undefined;
  const parts = commissionCounters(state, seat, id);
  const share =
    met || parts.length === 0 ? 1 : parts.reduce((sum, part) => sum + counterShare(part), 0) / parts.length;
  const spec = orderDef(id).commission;
  return {
    id,
    name: chipName(orderDef(id).name),
    ink: orderSuitFace(id).ink,
    met,
    parts,
    share,
    reward: spec === undefined ? '' : markBuildingKinds(commissionRewardText(spec)),
    whole: spec === undefined ? '' : describeCommission(spec).map((clause) => stripRefs(clause.text)).join(' '),
  };
}

// --- a charter's slip --------------------------------------------------------

/** What a charter opens, by kind. */
type CharterKind = 'technology' | 'building' | 'improvement' | 'unit' | 'rite';

/** Where a charter stands for this seat. */
export interface CharterStanding {
  /** The state in words: "Researched", "Being researched", "Pays now". */
  words: string;
  /** The figure beside the words, "64 / 130" or "3 / 7" or "2", or `null` for none. */
  figure: string | null;
  /** How far along, from 0 to 1, for the thin bar; `null` draws no bar. */
  share: number | null;
  /** Researched, built in every town, or a rite the towns can hold. */
  done: boolean;
}

/** One charter's slip, as plain data. */
export interface CharterSlip {
  id: OrderId;
  name: string;
  ink: InkId;
  kind: CharterKind | null;
  /** "Opens Astronomy, a technology", with keyword marks; empty for a charter that opens nothing. */
  opens: string;
  standing: CharterStanding | null;
  /**
   * What the charter's building or technology pays now, each voice rounded
   * (`explainCharterPays`); empty when it pays nothing, or when it opens an
   * improvement, a unit or a rite, which no line of the books names.
   */
  pays: PlateFigure[];
  /**
   * The card's own clauses, as the card face takes them: the keyword clause
   * left out (the tab says it), and a clause's face words where it has them.
   */
  clauses: CardClause[];
}

/** "A and B": the names a charter opens, joined. */
function namesWords(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]!}`;
}

/**
 * How many of this seat's towns have the thing, as a standing: "towns with
 * it 3 / 7", "none built yet 0 / 7", or "In every town".
 */
function townStanding(towns: number, have: number, words: string): CharterStanding {
  if (towns === 0) return { words: SHELF_WORDS.noTowns, figure: null, share: null, done: false };
  const figure = `${have} / ${towns}`;
  if (have >= towns) return { words: SHELF_WORDS.everyTown, figure, share: 1, done: true };
  return { words: have === 0 ? SHELF_WORDS.noneBuilt : words, figure, share: have / towns, done: false };
}

/**
 * **What a charter's building or technology pays this seat now**, each voice
 * rounded on its own and in the fixed order (`explainCharterPays`). A reading:
 * nothing is written.
 */
export function charterPays(state: GameState, seat: number, id: OrderId): PlateFigure[] {
  const paid = foldCharterPays(explainCharterPays(state, seat, id));
  const out: PlateFigure[] = [];
  for (const voice of COUNCIL_VOICES) {
    const amount = roundYield(paid[voice]);
    if (amount !== 0) out.push({ voice, amount });
  }
  return out;
}

/**
 * **Where a charter stands for this seat**, read from existing readings only:
 * the research bank and price for a technology (`bankedTowardTech`,
 * `techCostFor`), what a building pays (`charterPays`), the towns' own land
 * for an improvement (`ownedTiles`), the seat's units and the unlock gate for
 * a unit (`isUnlocked`), and the ability gate for a rite (`hasAbility`).
 */
export function charterStanding(state: GameState, seat: number, id: OrderId): CharterStanding | null {
  const player = playerById(state, seat);
  const unlocks = orderDef(id).charter?.unlocks;
  if (player === undefined || unlocks === undefined) return null;
  if (unlocks.tech !== undefined) {
    const tech = unlocks.tech;
    if (player.techsResearched.includes(tech)) {
      return { words: SHELF_WORDS.researched, figure: null, share: 1, done: true };
    }
    const cost = techCostFor(state, player, tech);
    const banked = bankedTowardTech(player, tech);
    // No rate: the slip shows the beakers and the price, never the turns.
    const progress = researchProgress(banked, cost, 0);
    const words =
      player.researching === tech ? SHELF_WORDS.researching : banked > 0 ? SHELF_WORDS.setAside : SHELF_WORDS.notResearched;
    // The bank can hold more than the price: science left over from earlier
    // research sits in the pool until the technology lands. The figure shows
    // no more than the price, as the bar is full at the price.
    const shown = Math.min(progress.banked, progress.cost);
    return { words, figure: `${shown} / ${progress.cost}`, share: progress.fraction, done: false };
  }
  const towns = citiesOf(state, seat);
  if (unlocks.building !== undefined) {
    // What the building pays, and not how many towns have built it (the user,
    // 2026-11-25: "no need to show how many cities have built a building").
    const pays = charterPays(state, seat, id).length > 0;
    return { words: pays ? SHELF_WORDS.paysNow : SHELF_WORDS.paysNothingYet, figure: null, share: null, done: false };
  }
  const works = charterImprovements(orderDef(id).charter);
  if (works.length > 0) {
    const have = towns.filter((city) =>
      ownedTiles(state, city).some((tile) => tile.improvement !== undefined && works.includes(tile.improvement)),
    ).length;
    return townStanding(towns.length, have, SHELF_WORDS.townsWithOne);
  }
  if (unlocks.unit !== undefined) {
    const type = unlocks.unit;
    if (!isUnlocked(state, seat, 'unit', type)) {
      return { words: SHELF_WORDS.notAvailable, figure: null, share: null, done: false };
    }
    const count = state.units.filter((unit) => unit.ownerId === seat && unit.type === type).length;
    return { words: SHELF_WORDS.inArmy, figure: String(count), share: null, done: false };
  }
  const rites = unlocks.rites ?? [];
  if (rites.length > 0) {
    const open = rites.every((rite) => hasAbility(state, seat, riteAbility(rite)));
    return { words: open ? SHELF_WORDS.riteOpen : SHELF_WORDS.riteClosed, figure: null, share: null, done: open };
  }
  return null;
}

/** What a charter opens, as keyword marks, and its kind. */
function charterOpens(id: OrderId): { kind: CharterKind | null; opens: string } {
  const unlocks = orderDef(id).charter?.unlocks;
  if (unlocks === undefined) return { kind: null, opens: '' };
  const kinds = SHELF_WORDS.kind;
  if (unlocks.tech !== undefined) {
    return {
      kind: 'technology',
      opens: SHELF_WORDS.opens(ref('tech', unlocks.tech, techDef(unlocks.tech).name), kinds.technology),
    };
  }
  if (unlocks.building !== undefined) {
    return {
      kind: 'building',
      opens: SHELF_WORDS.opens(ref('building', unlocks.building, buildingDef(unlocks.building).name), kinds.building),
    };
  }
  const works = charterImprovements(orderDef(id).charter);
  if (works.length > 0) {
    const names = works.map((work) => ref('improvement', work, improvementDef(work).name));
    return {
      kind: 'improvement',
      opens: SHELF_WORDS.opens(namesWords(names), works.length === 1 ? kinds.improvement : kinds.improvements),
    };
  }
  if (unlocks.unit !== undefined) {
    return { kind: 'unit', opens: SHELF_WORDS.opens(ref('unit', unlocks.unit, unitDef(unlocks.unit).name), kinds.unit) };
  }
  const rites = unlocks.rites ?? [];
  if (rites.length > 0) {
    const names = rites.map((rite) => ref('rite', rite, riteDef(rite).name));
    return { kind: 'rite', opens: SHELF_WORDS.opens(namesWords(names), rites.length === 1 ? kinds.rite : kinds.rites) };
  }
  return { kind: null, opens: '' };
}

/** A charter's slip for this seat. */
export function charterSlip(state: GameState, seat: number, id: OrderId): CharterSlip {
  const { kind, opens } = charterOpens(id);
  return {
    id,
    name: orderDef(id).name,
    ink: orderSuitFace(id).ink,
    kind,
    opens,
    standing: charterStanding(state, seat, id),
    pays: charterPays(state, seat, id),
    clauses: describeCard(id)
      .filter((one) => one.keyword === undefined && one.deferred !== true)
      .map((one) => (one.faceText === undefined ? one : { ...one, text: one.faceText })),
  };
}

// --- the builders --------------------------------------------------------------

/** What the screen hands the tab bar: the chosen tab, each tab's count, and which tabs hold something new. */
export interface TabsModel {
  chosen: HandTab;
  counts: Readonly<Record<HandTab, number>>;
  fresh: Readonly<Record<HandTab, boolean>>;
}

/**
 * **The tab bar**: three real buttons with `aria-pressed`, each with its
 * count in tabular mono, and a dot on a tab that holds something new. `nav`
 * prefixes each tab's `data-nav`, so the band's tabs and the whole-hand
 * layer's tabs are told apart by the arrow keys and the focus kept across a
 * redraw.
 */
export function tabsNode(model: TabsModel, nav: string, onChoose: (tab: HandTab) => void): HTMLElement {
  const bar = element('div', 'council-tabs');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', SHELF_WORDS.tabsLabel);
  for (const tab of HAND_TABS) {
    const chosen = model.chosen === tab;
    const fresh = model.fresh[tab] && !chosen;
    const button = element('button', 'council-tab') as HTMLButtonElement;
    button.type = 'button';
    button.dataset.tab = tab;
    button.dataset.nav = `${nav}:${tab}`;
    button.setAttribute('aria-pressed', String(chosen));
    button.setAttribute('aria-label', SHELF_WORDS.tabLabel(SHELF_WORDS.tab[tab], model.counts[tab], fresh));
    button.append(element('span', 'council-tab-name', SHELF_WORDS.tab[tab]));
    button.append(element('span', 'council-tab-count', String(model.counts[tab])));
    if (fresh) {
      const dot = element('span', 'council-tab-dot');
      dot.setAttribute('aria-hidden', 'true');
      dot.title = SHELF_WORDS.newTitle;
      button.append(dot);
    }
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      onChoose(tab);
    });
    bar.append(button);
  }
  return bar;
}

/** The slip's frame: the ink edge, the name and the "New" word. Its rows are the caller's. */
function slipFrame(
  id: OrderId,
  name: string,
  ink: InkId,
  state: { fresh: boolean; marked: boolean; extra: string },
): HTMLElement {
  const classes = ['council-slip', state.extra];
  if (state.fresh) classes.push('is-new');
  if (state.marked) classes.push('is-marked');
  const slip = element('article', classes.filter((one) => one !== '').join(' '));
  slip.dataset.ink = ink;
  slip.dataset.card = id;
  slip.dataset.nav = `slip:${id}`;
  slip.tabIndex = 0;
  slip.append(element('span', 'council-slip-tab'));
  const head = element('h4', 'council-slip-name');
  if (state.fresh) head.append(element('span', 'council-slip-new', SHELF_WORDS.isNew), ' ');
  head.append(name);
  slip.append(head);
  return slip;
}

/** A row of words at the left and a figure in tabular mono at the right. */
function slipRow(words: string, figure: HTMLElement | null, className = 'council-slip-row'): HTMLElement {
  const row = element('div', className);
  const said = element('span', 'council-slip-words');
  setDescriptorText(said, words);
  row.append(said);
  if (figure !== null) row.append(figure);
  return row;
}

/** The thin bar under the rows. */
function slipBar(share: number): HTMLElement {
  const bar = element('div', 'council-slip-bar');
  bar.setAttribute('aria-hidden', 'true');
  const fill = element('i');
  fill.style.setProperty('width', `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`);
  bar.append(fill);
  return bar;
}

/** A commission's slip: name, each part's measure and "have / need", a bar, and the reward. */
export function commissionSlipNode(slip: CommissionSlip, fresh: boolean, marked: boolean): HTMLElement {
  const node = slipFrame(slip.id, slip.name, slip.ink, { fresh, marked, extra: slip.met ? 'is-met' : '' });
  node.title = slip.whole;
  if (slip.met) {
    const mark = element('span', 'council-slip-met', `✓ ${SHELF_WORDS.met}`);
    node.append(slipRow(slip.parts[0]?.label ?? '', mark));
  } else {
    for (const part of slip.parts) {
      node.append(slipRow(part.label, element('span', 'council-slip-fig', counterFigure(part))));
    }
  }
  node.append(slipBar(slip.share));
  const reward = element('p', 'council-slip-text');
  reward.append(element('b', 'council-slip-lead', slip.met ? SHELF_WORDS.rewardKept : SHELF_WORDS.reward), ' ');
  const words = element('span');
  setDescriptorText(words, slip.reward);
  reward.append(words);
  node.append(reward);
  return node;
}

/** A charter's slip: name, what it opens and its kind, its state, a bar when there is a fraction, and its text. */
export function charterSlipNode(slip: CharterSlip, fresh: boolean, marked: boolean): HTMLElement {
  const done = slip.standing?.done === true;
  const node = slipFrame(slip.id, slip.name, slip.ink, { fresh, marked, extra: done ? 'is-done' : '' });
  node.title = slip.clauses.map((clause) => stripRefs(clause.text)).join(' ');
  if (slip.opens !== '') node.append(slipRow(slip.opens, null, 'council-slip-row council-slip-opens'));
  const standing = slip.standing;
  // What its building or technology pays now. A building's own row says
  // "Pays now" with the figures beside it; a technology's says where its
  // research stands, and the figures follow on their own row once it pays.
  const pays = slip.pays.length === 0 ? null : element('span', 'council-slip-fig council-slip-pays');
  for (const figure of slip.pays) pays?.append(plateFigureNode(figure));
  if (standing !== null) {
    const words = done ? `✓ ${standing.words}` : standing.words;
    const figure = slip.kind === 'building' ? pays : standing.figure === null ? null : element('span', 'council-slip-fig', standing.figure);
    node.append(slipRow(words, figure, done ? 'council-slip-row is-done' : 'council-slip-row'));
    if (standing.share !== null) node.append(slipBar(standing.share));
  }
  if (pays !== null && slip.kind !== 'building') node.append(slipRow(SHELF_WORDS.paysNow, pays));
  if (slip.clauses.length > 0) {
    // One block a clause, as the card face sets them.
    const text = element('div', 'council-slip-text');
    for (const clause of slip.clauses) {
      const line = element('span', 'council-slip-clause');
      setDescriptorText(line, clause.text);
      text.append(line);
    }
    node.append(text);
  }
  return node;
}

/**
 * **Fits each slip's text to its slip** in the row under the band, once the
 * shelf is on the page. The row is as tall as the hand's part of the window,
 * which can be short, so the text shows as many whole lines as fit under the
 * slip's rows, and none when not one line fits. Nothing is cut through the
 * middle of a line. The slip's title keeps the whole text, and the whole-hand
 * layer (H) shows every slip in full.
 */
export function fitSlips(shelf: HTMLElement): void {
  for (const slip of shelf.querySelectorAll<HTMLElement>('.council-slip')) {
    const text = slip.querySelector<HTMLElement>('.council-slip-text');
    if (text === null) continue;
    text.hidden = false;
    text.style.removeProperty('-webkit-line-clamp');
    text.style.removeProperty('line-clamp');
    const style = getComputedStyle(text);
    const line = Number.parseFloat(style.lineHeight);
    const foot = Number.parseFloat(getComputedStyle(slip).paddingBottom) || 0;
    if (!(line > 0)) continue;
    // The text's top inside the slip, and the room from there to the slip's padding.
    const room = slip.clientHeight - foot - text.offsetTop;
    const lines = Math.floor((room + 0.5) / line);
    if (lines < 1) {
      text.hidden = true;
      continue;
    }
    text.style.setProperty('-webkit-line-clamp', String(lines));
    text.style.setProperty('line-clamp', String(lines));
  }
}

/**
 * **A shelf**: the slips of one tab in a row that scrolls sideways (`form`
 * `'row'`, under the band) or in a grid that wraps (`'grid'`, in the
 * whole-hand layer). With none, one line of plain words.
 */
export function shelfNode(
  tab: Exclude<HandTab, 'orders'>,
  slips: readonly HTMLElement[],
  form: 'row' | 'grid',
): HTMLElement {
  const shelf = element('section', 'council-shelf');
  shelf.dataset.form = form;
  shelf.dataset.tab = tab;
  shelf.setAttribute('aria-label', SHELF_WORDS.tab[tab]);
  if (slips.length === 0) {
    shelf.append(
      element('p', 'council-shelf-empty', tab === 'commissions' ? SHELF_WORDS.noCommissions : SHELF_WORDS.noCharters),
    );
    return shelf;
  }
  // In the whole-hand layer a slip takes the layer's keys (`view:`, as its
  // cards do), so the arrows and the focus kept across a redraw never land
  // on the band's slip behind the layer.
  if (form === 'grid') for (const slip of slips) slip.dataset.nav = `view:${slip.dataset.card ?? ''}`;
  shelf.append(...slips);
  return shelf;
}

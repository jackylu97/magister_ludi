/**
 * **Your civ: the leader plate in play** (L2 of the new game mock-ups;
 * `docs/flags.md`, "New game and the leader sheet: the second pass is
 * approved", 2026-12-02). A plate on a lapis ribbon over the dimmed board, not
 * a full screen:
 * - the portrait on the ribbon, with the leader's name and people on its foot
 *   and the pennant at its side;
 * - the two abilities on two sheets of paper at the left, each with a "This
 *   turn" line;
 * - the unique unit and the unique building (or improvement) on two sheets at
 *   the right, each with "You can build it now" or "Opens with …";
 * - the two decks under the portrait, and one line for the next town.
 *
 * It is on `modalShell.ts` (the ×, Escape and a press on the ground close it),
 * behind the empire drawer's Leader row and the L key, and it is in
 * `gameDisposers` and the screen registry like every per-game screen. The
 * parts it shares with the new game's leader step are `leaderCards.ts`.
 *
 * Every figure is a reading
 * -------------------------
 * **This turn**: what each ability pays, gathered from the books and never
 * computed here (rule 5). The yield lines are `readEmpire`'s, the list the top
 * bar and the Ledger are built from, filtered by the card id on each line,
 * which for an ability is the ability's own id. The meter lines are
 * `readMeter`'s, filtered by the label they carry, because `MeterContribution`
 * carries no id. `foldThisTurn` is the one sum of those lines.
 *
 * **The uniques**: open or not is `isUnlocked`'s answer for a unit or a
 * building and `improvementOpenTo`'s for an improvement, asked of the
 * simulation and not worked out again here.
 *
 * **The next town**: `nextCityName`, the name the simulation gives the next
 * town this seat founds.
 */

import './leaderPlate.css';

import { seatInks } from '../art/seatInks';
import { nextCityName } from '../sim/cities';
import { type LeaderId, leaderDef } from '../sim/leaderData';
import { readEmpire, readMeter } from '../sim/readings';
import { isUnlocked } from '../sim/tech';
import { improvementOpenTo } from '../sim/improvements';
import type { ImprovementId } from '../sim/improvementData';
import { type GameState, playerById } from '../sim/state';
import { CITY_YIELD_KEYS, type CityYieldKey } from '../sim/resourceData';
import {
  type LeaderAbilityFace,
  type LeaderRowKind,
  type LeaderUniqueFace,
  LEADER_ROW_WORD,
  leaderFaces,
} from './leaderSelect';
import {
  LEADER_CARD_WORDS,
  PLATE_CLAUSE_BUDGET,
  type ThisTurnFigure,
  abilityNode,
  deckRowNode,
  leaderArchNode,
  leaderPennantNode,
  leaderUniqueCard,
  uniqueNode,
} from './leaderCards';
import { element } from './dom';
import { createModalShell } from './modalShell';
import { plateRibbonNode } from './plateRibbon';

/**
 * The word the evaluator writes at the head of every line a figure pays
 * (`CLASS_WORD.leader`, `statecraft/evaluator.ts`).
 *
 * Written here rather than imported because that table is private to the
 * evaluator, and pinned against its source by `test/ui/leaderScreens.test.ts` —
 * the same bargain `empireGoldDetail` already keeps with the treasury's labels.
 * It is read for the **meters** alone: a yield line carries the card's own id and
 * is filtered by that, because an id knows its class where a label only knows
 * its spelling.
 */
export const LEADER_SOURCE_WORD = 'Leader';

/**
 * What the plate says to a seat under no leader: a game set up before leaders,
 * or a config that names none. One sentence, no figure.
 */
export const LEADER_PLAIN_SEAT =
  'This seat has no leader: it plays the standard rules, with no ability and no unique unit or building of its own.';

/** The plate's title: "Your Civ", with the first letter in rubric as every sheet title. */
const PLATE_TITLE = 'Your Civ';

/** One line of the leader's ledger: what pays, what it reads, what it is worth. */
interface LeaderLedgerLine {
  /** The evaluator's own label — "Leader · the Qhapaq Ñan". */
  source: string;
  /**
   * **Whose line it is**: the ability's id, or the figure's own — the two ids
   * `liveEffects`' twelfth source pushes under (the second is the unique unit's
   * own row effects, which ride the law of the figure that may field the piece).
   * This is the handle the ability blocks group on.
   */
  card: string;
  /** The six voices, as the line carries them. All zero on a meter line. */
  yields: Partial<Record<CityYieldKey, number>>;
  /** A meter's own points, when the line is a meter's. */
  meter: { word: string; value: number } | null;
}

/** A voice-bag with only the voices that moved in it. Never a row of noughts. */
function bagOf(line: Partial<Record<CityYieldKey, number>>): Partial<Record<CityYieldKey, number>> {
  const bag: Partial<Record<CityYieldKey, number>> = {};
  for (const key of CITY_YIELD_KEYS) {
    const value = line[key] ?? 0;
    if (value !== 0) bag[key] = value;
  }
  return bag;
}

/** Two bags added. The fold of a list, and the only sum of one on this sheet. */
function addBag(
  into: Partial<Record<CityYieldKey, number>>,
  from: Partial<Record<CityYieldKey, number>>,
): void {
  for (const key of CITY_YIELD_KEYS) {
    const value = from[key] ?? 0;
    if (value !== 0) into[key] = (into[key] ?? 0) + value;
  }
}

/**
 * **Which id a meter line belongs to**, recovered from its label.
 *
 * `MeterContribution` carries no card id — it is a word and a number — so the
 * one handle a meter line offers is the label the evaluator writes, which is
 * `CLASS_WORD.leader` and then the card's own name. Built off the figure's own
 * sheet rather than off a table here, so a renamed ability moves both halves at
 * once and a line whose name nothing on the sheet answers to is simply not this
 * figure's.
 */
function labelsOf(leader: LeaderId): Map<string, string> {
  const def = leaderDef(leader);
  const map = new Map<string, string>();
  for (const ability of def.abilities) {
    map.set(`${LEADER_SOURCE_WORD} · ${ability.name}`, ability.id);
  }
  map.set(`${LEADER_SOURCE_WORD} · ${def.name}`, leader);
  return map;
}

/**
 * **Every line in this empire's books carrying the leader's name**, in the
 * order the books already print them: the towns first, then the empire's own,
 * then the two meters.
 *
 * A town's lines are summed **per label** across the realm, because a rule that
 * pays a hammer in every town prints one line per town in `readEmpire` and the
 * reader's question is what the rule pays, not what it pays in Uruk.
 */
export function leaderLedgerLines(state: GameState, playerId: number): LeaderLedgerLine[] {
  const player = playerById(state, playerId);
  const leader = player?.leader;
  if (!player || leader === undefined) return [];
  const labels = labelsOf(leader);
  const mine = new Set<string>(labels.values());

  const byLabel = new Map<string, LeaderLedgerLine>();
  const order: string[] = [];
  const take = (
    source: string,
    card: string,
    yields: Partial<Record<CityYieldKey, number>>,
  ): void => {
    const held = byLabel.get(source);
    if (held) {
      addBag(held.yields, yields);
      return;
    }
    byLabel.set(source, { source, card, yields: { ...yields }, meter: null });
    order.push(source);
  };

  const reading = readEmpire(state, playerId);
  for (const town of reading.towns) {
    for (const line of town.reading.lines) {
      if (typeof line.card !== 'string' || !mine.has(line.card)) continue;
      take(line.source, line.card, bagOf(line));
    }
  }
  for (const line of reading.lines) {
    if (typeof line.card !== 'string' || !mine.has(line.card)) continue;
    take(line.source, line.card, bagOf(line));
  }

  const lines = order.map((source) => byLabel.get(source)!);
  for (const meter of ['happiness', 'authority'] as const) {
    for (const entry of readMeter(state, playerId, meter).entries) {
      const card = labels.get(entry.source);
      if (card === undefined || entry.value === 0) continue;
      lines.push({
        source: entry.source,
        card,
        yields: {},
        meter: { word: meter, value: entry.value },
      });
    }
  }
  return lines;
}

/** The ledger's one fold: every voice every line pays, summed. */
export function foldLeaderLedger(
  lines: readonly LeaderLedgerLine[],
): Partial<Record<CityYieldKey, number>> {
  const total: Partial<Record<CityYieldKey, number>> = {};
  for (const line of lines) addBag(total, line.yields);
  return total;
}

/**
 * **What an ability pays this turn**, as the plate's "This turn" line prints
 * it: the yields of its lines (`foldLeaderLedger`, the one fold of the list) in
 * the top bar's order, then its meter lines summed by meter. An empty list is
 * "Nothing yet".
 */
export function foldThisTurn(lines: readonly LeaderLedgerLine[]): ThisTurnFigure[] {
  const yields = foldLeaderLedger(lines);
  const out: ThisTurnFigure[] = [];
  for (const key of CITY_YIELD_KEYS) {
    const value = yields[key] ?? 0;
    if (value !== 0) out.push({ key, value });
  }
  for (const meter of ['happiness', 'authority'] as const) {
    let value = 0;
    for (const line of lines) if (line.meter?.word === meter) value += line.meter.value;
    if (value !== 0) out.push({ key: meter, value });
  }
  return out;
}

/** One of the two rules, with what it is paying the empire as the board stands. */
interface LeaderAbilityRow extends LeaderAbilityFace {
  /** The books' own lines carrying this rule's id. Gathered, never priced. */
  lines: LeaderLedgerLine[];
}

/** One of the two rows nobody else may raise, and where this seat stands with it. */
interface LeaderUniqueRow extends LeaderUniqueFace {
  /** The eyebrow: "Unique unit", "Unique building". */
  word: string;
  /** The simulation's own answer for this seat, this turn. */
  open: boolean;
  /** The plate's state line: "You can build it now", or "Opens with …". */
  note: string;
}

/** The figure this seat plays, as this sheet reads it. `null` for a plain seat. */
function faceOf(state: GameState, playerId: number) {
  const leader = playerById(state, playerId)?.leader;
  if (leader === undefined) return null;
  return leaderFaces().find((face) => face.id === leader) ?? null;
}

/** Both rules, each with its own lines out of the empire's books. */
export function leaderAbilityRows(state: GameState, playerId: number): LeaderAbilityRow[] {
  const face = faceOf(state, playerId);
  if (!face) return [];
  const lines = leaderLedgerLines(state, playerId);
  return face.abilities.map((ability) => ({
    ...ability,
    lines: lines.filter((line) => line.card === ability.id),
  }));
}

/**
 * Both rows, with the gate asked of the simulation.
 *
 * `isUnlocked` and nothing beside it: the rule is two questions — does this
 * seat's figure name the row, and has the row's own learning come — and a
 * second reading of it here would be a second gate that could disagree with the
 * build list a player is looking at.
 */
export function leaderUniqueRows(state: GameState, playerId: number): LeaderUniqueRow[] {
  const face = faceOf(state, playerId);
  if (!face) return [];
  return face.uniques.map((row) => {
    // **The gate each kind owns.** A soldier and a hall are queue rows and
    // `isUnlocked` answers for them; a work of the ground is not a queue row at
    // all, so its two questions — does this seat's figure name it, has its own
    // technology come — are asked of the function that owns them
    // (`improvementOpenTo`, batch L8) rather than of a third reading here.
    const open =
      row.kind === 'improvement'
        ? improvementOpenTo(state, playerId, row.id as ImprovementId)
        : isUnlocked(state, playerId, row.kind, row.id);
    return {
      ...row,
      word: LEADER_ROW_WORD[row.kind as LeaderRowKind],
      open,
      note: open ? LEADER_CARD_WORDS.buildNow : LEADER_CARD_WORDS.opens(row.opens),
    };
  });
}

/**
 * **The name of the next town this seat founds**: `nextCityName`, the
 * simulation's own answer, so the plate and the founding can never disagree.
 * `null` for a seat under no leader, whose plate prints no line.
 */
export function leaderNextTown(state: GameState, playerId: number): string | null {
  const player = playerById(state, playerId);
  if (player === undefined || player.leader === undefined) return null;
  return nextCityName(state, playerId);
}

// --- the sheet --------------------------------------------------------------

export interface LeaderSheet {
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  refresh(): void;
  dispose(): void;
}

interface LeaderSheetOptions {
  overlay: HTMLElement;
  body: HTMLElement;
  closeButton: HTMLElement;
  trigger?: HTMLElement | null;
  getState: () => GameState;
  getPlayerId: () => number;
  onOpen?: () => void;
}

export function createLeaderSheet(options: LeaderSheetOptions): LeaderSheet {
  const { overlay, body, closeButton, trigger, getState, getPlayerId } = options;
  /**
   * True from the opening until the first drawing. The plate arrives with a
   * short rise only then: a redraw while it is up (the books changed under it)
   * must not play the arrival again.
   */
  let arriving = false;

  /** A sheet of paper on the plate, holding one ability or one unique. */
  function paper(content: HTMLElement): HTMLElement {
    const sheet = element('div', 'lp-paper lc-paper');
    sheet.append(content);
    return sheet;
  }

  function render(): void {
    const state = getState();
    const seat = getPlayerId();
    body.replaceChildren();
    body.classList.toggle('is-arriving', arriving);
    arriving = false;
    const player = playerById(state, seat);
    const face = faceOf(state, seat);
    if (!player || face === null) {
      const empty = element('p', 'leader-empty lp-empty', LEADER_PLAIN_SEAT);
      body.append(empty);
      return;
    }
    const inks = seatInks(player);

    const title = element('h2', 'lp-title', PLATE_TITLE);

    // The ribbon runs from edge to edge behind the middle row.
    const trip = element('div', 'lp-trip');
    trip.append(plateRibbonNode('band'));

    const left = element('div', 'lp-wing is-left');
    for (const row of leaderAbilityRows(state, seat)) {
      left.append(paper(abilityNode(row, foldThisTurn(row.lines))));
    }

    const centre = element('div', 'lp-centre');
    // The seat's own pair, for a leader with no portrait: the window shows the
    // charge on the seat's ink, as the board does.
    const seatColours = {
      color: inks.primary,
      secondary: inks.secondary,
      ...(player.charge === undefined ? {} : { charge: player.charge }),
    };
    centre.append(leaderArchNode(face, seatColours));
    const caption = element('div', 'lp-caption lc-dark');
    caption.append(element('p', 'lp-name', face.name), element('p', 'lp-people', face.people));
    centre.append(caption);
    const pennant = leaderPennantNode(inks, player.leader, player.charge, seat);
    pennant.classList.add('lp-pennant');
    centre.append(pennant);

    const right = element('div', 'lp-wing is-right');
    for (const row of leaderUniqueRows(state, seat)) {
      right.append(
        paper(
          uniqueNode(leaderUniqueCard(row, PLATE_CLAUSE_BUDGET), {
            nameLinked: true,
            state: { open: row.open, text: row.note },
          }),
        ),
      );
    }
    trip.append(left, centre, right);

    const under = element('div', 'lp-under lc-dark');
    under.append(deckRowNode(face));

    body.append(title, trip, under);
    const town = leaderNextTown(state, seat);
    if (town !== null) {
      const line = element('p', 'lp-town lc-dark');
      line.append(element('span', 'lp-town-label', LEADER_CARD_WORDS.nextTown), element('b', 'lp-town-name', town));
      body.append(line);
    }
  }

  const shell = createModalShell({
    overlay,
    body,
    closeButton,
    trigger,
    onOpen: () => options.onOpen?.(),
    onShow: () => {
      arriving = true;
    },
    draw: render,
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

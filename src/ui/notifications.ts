/**
 * The notification channel: what the game has to *tell* the player, and the
 * memory of everything it has already told them.
 *
 * There are two voices in this interface and they were sharing one slot. A
 * **refusal** ("You have ended turn 12") belongs in the bottom-left context
 * card, because that is where the player is already looking when an order is
 * bounced — it is a reply to a gesture, and it goes back where the gesture came
 * from. **News** ("Granary completed in Uruk", "A barbarian camp menaces the
 * frontier") is the opposite: nobody asked for it, it can arrive while the
 * player is reading a city screen, and a line that whispers it into a corner and
 * fades in a beat and a half is a line that is missed. So news graduates to a
 * toast under the top bar and, permanently, to a log.
 *
 * This module is the half of that with no DOM in it — for `saves.ts`'s reason.
 * The log is a capped per-seat list with an unread count, and the sighting
 * watcher is a set difference over the local seat's knowledge; both are exactly
 * the kind of thing that goes quietly wrong and is invisible until it does, so
 * both are ordinary data structures the node-environment suite can drive.
 * `toasts.ts` and `notificationsPanel.ts` are the surfaces.
 *
 * The log is a courtesy, not a record
 * -----------------------------------
 * It is **view state**, in the same class as the selection and the skip set: it
 * is not in `GameState`, it is not in the save, it does not replay, and a new
 * game or a load starts it empty. A save's log is the *command* log
 * (`sim/game.ts`), which is the thing that is actually authoritative about what
 * happened; this list is a convenience for a player who looked away for a turn.
 * Two seats at one table therefore keep two logs, and switching chairs shows the
 * chair's own — the hot-seat harness rule (CLAUDE.md, hard rule 3): a seat may
 * only ever be told what that seat was told.
 */

import { type DiscoveryKind, discoveryKindTech } from '../sim/discoveryData';
import { capitalCityOf, type GameState, type ReligionId, cityReligion, playerById } from '../sim/state';
import { hasTech } from '../sim/tech';
import { HIDDEN, isVisibleTo, visibilityAt } from '../sim/visibility';
import { beliefDef, isBeliefId } from '../sim/religionData';
import { CHARTER_TECH_IDS, type TechId, techDef } from '../sim/techData';
import { cityHoldsPost, postGold } from '../sim/routes';
import { missionIsOpen, missionTurnsLeft, missionsOf } from '../sim/missions';
import type { CellRef } from './mapView';
import { seatName } from '../sim/leaderData';

/**
 * One thing a notification can make happen when it is clicked or tapped.
 *
 * A discriminated union rather than a bare `CellRef` because "pan the camera
 * there" is one *kind* of action and, eventually, not the only one — a future
 * entry might open a city panel or a tech instead of just looking at it. The
 * toast stack and the chronicle both take this whole, and the caller that
 * knows what to do with each kind (`main.ts`'s `runAction`) switches on
 * `kind` with a `never` default, so a new member of this union fails to
 * compile wherever it goes unhandled rather than silently doing nothing.
 *
 * `openStatecraft` is the second member and deliberately carries no cell: the
 * screen it opens is about the empire, not a hex, exactly as the `statecraft`
 * turn blocker takes no camera move either (`controls.ts`'s `focusBlocker`).
 * It exists for the one announcement that fires when the *first* draft a game
 * ever deals appears — see `showStatecraftOffer`'s caller in `main.ts` — so a
 * player who has never opened the screen is handed the door to it rather than
 * only a badge on a chip they have not learned to read yet.
 *
 * `openGreatPerson` is the third, and it is `openStatecraft`'s twin one bucket
 * over (`docs/great-people.md`): it carries no cell for that member's reason
 * exactly — a name is offered to the *empire*, not to a hex, which is why the
 * `greatPerson` turn blocker takes no camera move either. It exists so the line
 * that says a great person is waiting is a line the player can *press*, rather
 * than a sentence pointing at a chip and a keyboard shortcut nobody has learned.
 *
 * `openTech` is the fourth (Scientific batch S10). It carries a technology
 * rather than a cell: its click opens the star chart centred on that node,
 * with a ring around it for a moment. Its one sender is the line that says a
 * drafted charter has opened a technology for research (`charterOpenedText`),
 * because the shortest way from that news to the node is one click.
 */
export type NotificationAction =
  | { kind: 'pan'; cell: CellRef }
  | { kind: 'openStatecraft' }
  | { kind: 'openGreatPerson' }
  | { kind: 'openTech'; tech: TechId }
  // The Caravans screen. Its one sender is the line that says a trading post
  // is established (`postEstablishedText`).
  | { kind: 'openTrade' }
  | { kind: 'openWorkRace' };

/**
 * One thing that happened, as the player is told it.
 *
 * `action` is optional and is what makes an entry *navigable*: a completion, a
 * cleared camp, a sighted ruin all happened somewhere, and an entry that
 * carries a `pan` action can take the camera there when it is clicked. News
 * about the empire as a whole — a meter going under, an autosave warning — has
 * no action and is a plain line, which is why the field is optional rather
 * than a sentinel nobody can distinguish from a real one.
 */
export interface NotificationEntry {
  /** The turn it was announced on. Stamped by the caller, from the live state. */
  turn: number;
  text: string;
  action?: NotificationAction;
  /**
   * The drawn mark that leads the line (batch SS1, the Scholar's Study news
   * marks). Absent on news the boards gave no mark; such a line keeps a
   * leading character, if it has one, in the same slot (`newsMark.ts`).
   */
  mark?: NewsMarkKind;
  /** The mark's ink, as a custom property name (`--lapis`). Defaults per mark. */
  ink?: string;
  /** The name in the line that is news. It is set in red ink. It must occur in `text`. */
  news?: string;
}

/**
 * The five kinds of news the Marks board drew a mark for, and culture, whose
 * mark is the culture yield's own: an age opens (the sun on the horizon), a
 * Triumph (the arch), a great person (the laurel), research (the compass star)
 * and a bead (the bead on its wire). And a wonder of the seat's own (the temple
 * front of the In play screen, stage 4 of the Council and In play board): its
 * page is its announcement, so it gets no toast, as an age opening gets none.
 * And news about a thing the seat holds (the plain seal, Quiet Table build
 * stage 1): a ring and a dot, small, so the toast keeps its size.
 */
export type NewsMarkKind = 'age' | 'triumph' | 'greatPerson' | 'research' | 'bead' | 'culture' | 'wonder' | 'held';

/**
 * Whether an entry should render as a control rather than plain text.
 *
 * Two things have to both be true — the entry has something to do (an
 * `action`) and the surface has something to do it with (a handler) — and
 * `toasts.ts` and `notificationsPanel.ts` each need exactly this test to
 * decide between a `<button>` and a `<div>`/`<p>`. Pulled out once, here,
 * rather than left as an inline `&&` in each of the two DOM modules: it is the
 * one piece of that decision with no DOM in it, so it is the one piece a test
 * can pin without a browser.
 */
export function isActionable(entry: NotificationEntry, hasHandler: boolean): boolean {
  return entry.action !== undefined && hasHandler;
}

/**
 * How many entries one seat keeps.
 *
 * A hundred is roughly a long session's worth of news, and the point of the cap
 * is that this list is unbounded otherwise: it grows on every completion, every
 * blow, every sighting, for as long as the tab is open. Oldest out first, which
 * is the only sensible end to drop from — the newest entry is the one the player
 * opened the panel to read.
 */
export const NOTIFICATION_CAP = 100;

export interface NotificationLog {
  /** Files an entry against one seat. Newest-first from then on. */
  push(seatId: number, entry: NotificationEntry): void;
  /** That seat's entries, **newest first** — panel order, so nothing reverses. */
  entries(seatId: number): readonly NotificationEntry[];
  /** How many have arrived for that seat since it last opened the panel. */
  unread(seatId: number): number;
  /** The panel opened: that seat has now seen everything it holds. */
  markRead(seatId: number): void;
  /** A new game, or a loaded one. Every seat's log and every unread count. */
  clear(): void;
  /** The cap this log was built with. Read by tests and by nothing else. */
  readonly cap: number;
}

interface NotificationLogOptions {
  /** Entries kept per seat. Defaults to `NOTIFICATION_CAP`. */
  cap?: number;
}

/**
 * A per-seat log.
 *
 * Keyed by seat id in a `Map` rather than an array indexed by player id, because
 * this is view state and has no stake in the "player id === array index"
 * assumption the simulation's parallel arrays make (CLAUDE.md's trap). Nothing
 * about an *outcome* is decided by iterating it, so the map's order is nobody's
 * business — the only iteration is `clear`, which empties it.
 */
export function createNotificationLog(options: NotificationLogOptions = {}): NotificationLog {
  const cap = Math.max(1, options.cap ?? NOTIFICATION_CAP);
  const bySeat = new Map<number, NotificationEntry[]>();
  const unreadBySeat = new Map<number, number>();

  function listFor(seatId: number): NotificationEntry[] {
    let list = bySeat.get(seatId);
    if (!list) {
      list = [];
      bySeat.set(seatId, list);
    }
    return list;
  }

  return {
    cap,
    push(seatId, entry): void {
      const list = listFor(seatId);
      // Unshifted rather than pushed: the panel reads newest-first and so does
      // the toast stack, so the list is *stored* in the order it is read and
      // nothing downstream has to remember to reverse it.
      list.unshift(entry);
      if (list.length > cap) list.length = cap;
      // Clamped to what is actually there: a seat that has been away long
      // enough to overflow the cap cannot be owed more unread entries than the
      // log still holds, and a badge promising forty lines above a list of
      // twenty would be the interface counting things it has thrown away.
      unreadBySeat.set(seatId, Math.min((unreadBySeat.get(seatId) ?? 0) + 1, list.length));
    },
    entries(seatId): readonly NotificationEntry[] {
      return bySeat.get(seatId) ?? [];
    },
    unread(seatId): number {
      return unreadBySeat.get(seatId) ?? 0;
    },
    markRead(seatId): void {
      unreadBySeat.set(seatId, 0);
    },
    clear(): void {
      bySeat.clear();
      unreadBySeat.clear();
    },
  };
}

// --- sightings ---------------------------------------------------------------

/**
 * The things a seat can *come to know about* without issuing an order for it.
 * Every kind of discovery site is ground; a camp is an occupation. See the fog
 * split in `render3d/sites3d.ts` — this module answers the same two questions
 * the renderer does, and deliberately with the same two rules, and since the
 * layers landed it answers a **third** with it: a seat is not told about a site
 * its empire has no word for (`discoveryKindTech`), because a notice for a thing
 * the board is not drawing is a line pointing at nothing.
 *
 * A union over `DiscoveryKind` rather than a hand-written list, so a fifth layer
 * cannot ship a sighting nobody wrote a sentence for.
 */
type SightingKind = DiscoveryKind | 'camp';

/** One thing the local seat has just learned is there. */
interface Sighting {
  kind: SightingKind;
  col: number;
  row: number;
  /** The line the interface announces, written here so a test can pin it. */
  text: string;
}

/**
 * What each sighting says. Ruins and villages are a discovery — an invitation —
 * and read as one; a camp is a threat and reads as one.
 */
const SIGHTING_TEXT: Readonly<Record<SightingKind, string>> = {
  ruins: 'You sight ancient ruins.',
  village: 'You sight a tribal village.',
  antiquity: 'Your surveyors mark a barrow worth opening.',
  wreck: 'Your lookouts sight something adrift.',
  camp: 'A barbarian camp menaces the frontier.',
};

interface SightingWatcher {
  /**
   * Everything this seat has learned since the last poll or baseline, in map
   * order then camp order — arrays, never a set's iteration order, because a
   * player reading two lines should get them in the same order twice.
   */
  poll(state: GameState, seatId: number): Sighting[];
  /**
   * Takes the same reading and emits **nothing**: this seat now counts as
   * already told. The silent half, and the whole reason seat switching does not
   * produce a toast storm — see `createSightingWatcher`.
   */
  baseline(state: GameState, seatId: number): void;
  /** Forgets every seat. A new game, or a loaded one: nobody has seen anything. */
  reset(): void;
}

/**
 * The identity of a thing that can be sighted — what "the same one" means.
 *
 * A discovery site is identified by its kind and its hex, and that is enough
 * because `Tile.discovery` can only ever be *removed* (CLAUDE.md's trap): a ruin
 * a scout consumed never comes back, and no ruin is ever founded mid-game, so a
 * key that has been seen once can never legitimately arrive again.
 *
 * **A camp carries its founding turn**, and that is the whole of the "appearance
 * epoch" rule. Camps follow the *occupation* fog rule — drawn, and here
 * announced, only while the seat can see them right now — so a patrol that walks
 * past a camp, loses sight of it and comes back would re-announce the same camp
 * forever if identity were the hex alone. It is not: `(col, row, foundedTurn)`
 * is one camp for its whole life, and it is announced exactly once per seat. A
 * camp burnt out and a *new* camp mustered on the same hex ten turns later is a
 * different founding and is genuinely new news, so it announces again — which is
 * the reading a player wants, because it is a new threat on ground they thought
 * they had cleared.
 */
function sightingKey(sighting: Sighting, epoch: number): string {
  return `${sighting.kind}:${sighting.col},${sighting.row}:${epoch}`;
}

/**
 * The diff engine behind the sighting toasts.
 *
 * Deliberately a **monotone set of what has been announced** rather than a diff
 * of two consecutive snapshots, and the two differ in exactly the case that
 * matters: something that leaves the current reading and comes back. A snapshot
 * diff re-fires on the return; a told-set does not. Since "told" is per seat and
 * per identity (`sightingKey`), all three rules the design asks for fall out of
 * one structure:
 *
 *   · a ruin explored ⇒ announced once, ever, to that seat;
 *   · a camp seen ⇒ announced once per camp, however often it leaves sight;
 *   · a seat sitting down ⇒ `baseline`, which files everything currently known
 *     as told without saying any of it. That is the seat-switch rule: the new
 *     seat's whole world is already-known, so the next poll speaks only about
 *     what changed *while they were playing*.
 *
 * It is pure view-layer work: nothing here writes to the state, and the state
 * has no idea it is being watched. The reading is a scan of the map's tiles plus
 * the camps array, which is one property test per tile on a board of at most a
 * few tens of thousands — cheap enough to run after every command, which is
 * where it is called from (`controls.ts`'s `commit`).
 */
export function createSightingWatcher(): SightingWatcher {
  const toldBySeat = new Map<number, Set<string>>();

  function toldFor(seatId: number): Set<string> {
    let told = toldBySeat.get(seatId);
    if (!told) {
      told = new Set<string>();
      toldBySeat.set(seatId, told);
    }
    return told;
  }

  /**
   * Everything this seat currently knows is there, each with the epoch its
   * identity is keyed by. Sites first, in map order, then camps in `state.camps`
   * order — both arrays, so two polls of one state read the same way round.
   */
  function reading(state: GameState, seatId: number): { sighting: Sighting; epoch: number }[] {
    const found: { sighting: Sighting; epoch: number }[] = [];

    for (const tile of state.map.tiles) {
      const kind = tile.discovery;
      if (!kind) continue;
      // The *ground* rule: a chart remembers a coastline, and it remembers a
      // ruin. Explored is enough — a site the seat has walked past and left
      // behind is still a site they know about.
      if (visibilityAt(state, seatId, tile.col, tile.row) === HIDDEN) continue;
      // The gate, read off the one lookup the reducer refuses with and the board
      // draws with (`discoveryKindTech`): an empire with no word for buried
      // antiquities is not told about one. See `SightingKind`.
      const gate = discoveryKindTech(kind);
      if (gate !== null && !hasTech(state, seatId, gate)) continue;
      found.push({
        sighting: { kind, col: tile.col, row: tile.row, text: SIGHTING_TEXT[kind] },
        epoch: 0,
      });
    }

    for (const camp of state.camps) {
      // The *occupation* rule: a camp is a thing that is there now. Remembered
      // ground says nothing about whether it still stands, so only a seat that
      // can see the hex right now is told about it.
      if (!isVisibleTo(state, seatId, camp.col, camp.row)) continue;
      found.push({
        sighting: { kind: 'camp', col: camp.col, row: camp.row, text: SIGHTING_TEXT.camp },
        epoch: camp.foundedTurn,
      });
    }

    return found;
  }

  return {
    poll(state, seatId): Sighting[] {
      const told = toldFor(seatId);
      const fresh: Sighting[] = [];
      for (const { sighting, epoch } of reading(state, seatId)) {
        const key = sightingKey(sighting, epoch);
        if (told.has(key)) continue;
        told.add(key);
        fresh.push(sighting);
      }
      return fresh;
    },
    baseline(state, seatId): void {
      const told = toldFor(seatId);
      for (const { sighting, epoch } of reading(state, seatId)) {
        told.add(sightingKey(sighting, epoch));
      }
    },
    reset(): void {
      toldBySeat.clear();
    },
  };
}

// --- religion ----------------------------------------------------------------

/**
 * The four things a seat is told about a faith — its own or somebody else's.
 *
 * `SightingKind`'s twin one system over, and it exists for the same reason: the
 * simulation reports **nothing** about religion. There is no `TurnReport` field
 * for a founding and no `CommandResult` field for a conversion, and that is
 * correct rather than an oversight — unlike a blow or a cleared camp, every one
 * of these is a *standing fact about the board* that survives the resolution
 * that produced it (`GameState.religions` holds the founding, `City.followers`
 * holds the banner). A difference that can still be read off the state afterwards
 * is a difference the interface may read for itself, which is exactly the split
 * `TurnReport.triumphs`' docblock draws.
 *
 * A mission has a watcher of its own (`createMissionWatcher`).
 */
type ReligionNewsKind = 'founded' | 'converted' | 'enhanced';

/** One thing about a faith the local seat has just learned. */
interface ReligionNews {
  kind: ReligionNewsKind;
  /** The line the interface announces, written here so a test can pin it. */
  text: string;
  /** Where it happened, for the chronicle's pan. Absent for news about the world. */
  cell?: CellRef;
}

interface ReligionWatcher {
  /**
   * Everything about religion this seat has learned since the last poll or
   * baseline, in one fixed order: foundings, enhancements, then
   * conversions — religions in founding order and towns in `state.cities` order,
   * so two polls of one state read the same way round.
   */
  poll(state: GameState, seatId: number): ReligionNews[];
  /** Takes the same reading and says nothing. `SightingWatcher.baseline`'s half. */
  baseline(state: GameState, seatId: number): void;
  /** Forgets every seat. A new game, or a loaded one. */
  reset(): void;
}

/**
 * A religion's name after a possessive — "Hypatia's Way of the Reed". The
 * possessive is the founder's `seatName`: a leader's name, or a leaderless
 * seat's own name, and "'s" reads well after every leader on the sheet.
 *
 * A player can add a leading article when renaming a religion. Drop it after
 * a possessive, so the notification reads "Hypatia's Way of the Reed".
 */
function possessed(name: string): string {
  return name.startsWith('the ') ? name.slice(4) : name;
}

/**
 * The diff behind the religion toasts.
 *
 * **Two structures, because there are two kinds of news here**, and collapsing
 * them would get one of the two wrong:
 *
 *   · a founding and an enhancement are things that *happened
 *     once*, so they are a monotone told-set keyed by identity —
 *     `createSightingWatcher`'s structure and its argument verbatim;
 *   · a **conversion is a change**, so it is a snapshot of what each town
 *     believed last time this seat looked. A told-set would announce a town
 *     turning to the Hearth Cult once and stay silent for ever after, including
 *     the turn a rival took it and the turn it came back — and a town changing
 *     hands of faith twice is two pieces of news, not one.
 *
 * Seat-filtered where the fiction demands it and not where it does not. A
 * founding and an enhancement are **world** news (a religion is a public thing,
 * and `reportWonders` is the precedent for announcing what a rival did), and a conversion is
 * announced only for this seat's **own** towns, because whose town turned is
 * what makes it news.
 */
export function createReligionWatcher(): ReligionWatcher {
  const toldBySeat = new Map<number, Set<string>>();
  const faithBySeat = new Map<number, Map<number, ReligionId | null>>();

  function toldFor(seatId: number): Set<string> {
    let told = toldBySeat.get(seatId);
    if (!told) {
      told = new Set<string>();
      toldBySeat.set(seatId, told);
    }
    return told;
  }

  function faithFor(seatId: number): Map<number, ReligionId | null> {
    let seen = faithBySeat.get(seatId);
    if (!seen) {
      seen = new Map<number, ReligionId | null>();
      faithBySeat.set(seatId, seen);
    }
    return seen;
  }

  /** Every one-time fact this seat currently knows, keyed by its identity. */
  function facts(state: GameState, seatId: number): { key: string; news: ReligionNews }[] {
    const found: { key: string; news: ReligionNews }[] = [];
    for (const religion of state.religions) {
      const mine = religion.founderId === seatId;
      const founder = seatName(state, religion.founderId);
      found.push({
        key: `founded:${religion.id}`,
        news: {
          kind: 'founded',
          text: mine
            ? `You founded ${religion.name}`
            : `${founder} founded ${religion.name}`,
        },
      });
      // A **list** since schema 29, and one fact per belief rather than one per
      // religion: the key already carries the belief's id, so a second
      // enhancement announces itself and the first stays announced.
      for (const enhancer of religion.enhancer) {
        if (!isBeliefId(enhancer)) continue;
        found.push({
          key: `enhanced:${religion.id}:${enhancer}`,
          news: {
            kind: 'enhanced',
            text: mine
              ? `${religion.name} is enhanced — ${beliefDef(enhancer).name}`
              : `${founder} enhanced ${religion.name}`,
          },
        });
      }
    }
    return found;
  }

  /** What each of this seat's own towns believes right now. */
  function banners(state: GameState, seatId: number): Map<number, ReligionId | null> {
    const now = new Map<number, ReligionId | null>();
    for (const city of state.cities) {
      if (city.ownerId !== seatId) continue;
      now.set(city.id, cityReligion(city));
    }
    return now;
  }

  return {
    poll(state, seatId): ReligionNews[] {
      const told = toldFor(seatId);
      const fresh: ReligionNews[] = [];
      for (const { key, news } of facts(state, seatId)) {
        if (told.has(key)) continue;
        told.add(key);
        fresh.push(news);
      }
      const seen = faithFor(seatId);
      const now = banners(state, seatId);
      for (const [cityId, followed] of now) {
        const before = seen.get(cityId);
        // `before === undefined` is a town this seat has never looked at — a
        // captured one, a freshly founded one — and it is *not* news that its
        // people believe what they already believed. Only a town that was
        // watched believing something else has turned.
        if (before !== undefined && before !== followed && followed !== null) {
          const religion = state.religions[followed];
          const city = state.cities.find((town) => town.id === cityId);
          if (religion && city) {
            const founder = seatName(state, religion.founderId);
            fresh.push({
              kind: 'converted',
              text:
                religion.founderId === seatId
                  ? `${city.name} now follows ${religion.name}`
                  : `${city.name} now follows ${founder}'s ${possessed(religion.name)}`,
              cell: { col: city.col, row: city.row },
            });
          }
        }
        seen.set(cityId, followed);
      }
      // A town this seat no longer owns is forgotten, so a city retaken years
      // later is looked at fresh rather than compared against a banner it flew
      // under somebody else.
      for (const cityId of [...seen.keys()]) if (!now.has(cityId)) seen.delete(cityId);
      return fresh;
    },
    baseline(state, seatId): void {
      const told = toldFor(seatId);
      for (const { key } of facts(state, seatId)) told.add(key);
      faithBySeat.set(seatId, banners(state, seatId));
    },
    reset(): void {
      toldBySeat.clear();
      faithBySeat.clear();
    },
  };
}

// --- trading posts -------------------------------------------------------------

/**
 * The line a newly established trading post announces. The post stays when its
 * caravan leaves, which is the reason to tell the player: the route may now be
 * sent somewhere else. A press opens the Caravans screen (`openTrade`).
 */
export function postEstablishedText(town: string, gold: number, connects = false): string {
  const pays = gold > 0 ? ` It pays +${gold} gold a turn.` : '';
  if (connects) return `${town} is connected: your trading post there is established.${pays} You can move its caravan and keep the post.`;
  return `Your trading post in ${town} is established.${pays} You can move its caravan and keep the post.`;
}

/** One newly established post: the town and what the post pays now. */
export interface PostNews {
  cityId: number;
  town: string;
  gold: number;
  /** The town is the seat's own and not its capital, so the post connects it. */
  connects: boolean;
}

/**
 * The watcher behind the trading post toast: the towns where this seat's post
 * became established since it was last asked.
 *
 * The charter watcher's shape and its reasons. A post is established by a
 * comparison of two turns (`cityHoldsPost`, `routes.ts`), in a turn's
 * resolution and with no command of the seat's own, so the news is read off the
 * state. An established post is permanent, so a town in the list that the seat
 * was not told about is the news. A seat sitting down is baselined silently.
 * Towns in `state.cities` order, so two posts on one turn are announced in the
 * same order every time.
 */
interface PostWatcher {
  poll(state: GameState, seatId: number): PostNews[];
  baseline(state: GameState, seatId: number): void;
  reset(): void;
}

export function createPostWatcher(): PostWatcher {
  const toldBySeat = new Map<number, number[]>();

  function held(state: GameState, seatId: number): number[] {
    return state.cities.filter((city) => cityHoldsPost(state, city, seatId)).map((city) => city.id);
  }

  return {
    poll(state, seatId): PostNews[] {
      const now = held(state, seatId);
      const told = toldBySeat.get(seatId);
      toldBySeat.set(seatId, now);
      if (told === undefined) return [];
      const news: PostNews[] = [];
      for (const id of now) {
        if (told.includes(id)) continue;
        const city = state.cities.find((one) => one.id === id);
        if (city === undefined) continue;
        news.push({ cityId: id, town: city.name, gold: postGold(state, city, seatId),
          connects: city.ownerId === seatId && capitalCityOf(state, seatId)?.id !== id });
      }
      return news;
    },
    baseline(state, seatId): void {
      toldBySeat.set(seatId, held(state, seatId));
    },
    reset(): void {
      toldBySeat.clear();
    },
  };
}

// --- missions ------------------------------------------------------------------

/** One thing that happened to a mission of this seat's: it was placed, or it opened. */
export interface MissionNews {
  town: string;
  cell: CellRef;
  /** The line the interface announces. */
  text: string;
}

/**
 * The watcher behind the mission toasts: the towns where this seat's preacher
 * arrived, and the towns where its mission opened, since it was last asked.
 *
 * The trading post watcher's shape and its reasons: both things usually happen
 * while a turn resolves, with no command of the seat's own, so the news is read
 * off the state (`City.missions`). A mission that is placed and open in one
 * reading is told once, as open.
 */
interface MissionWatcher {
  poll(state: GameState, seatId: number): MissionNews[];
  baseline(state: GameState, seatId: number): void;
  reset(): void;
}

export function createMissionWatcher(): MissionWatcher {
  /** By seat: each town with a mission of the seat's, and whether it was open. */
  const toldBySeat = new Map<number, Map<number, boolean>>();

  function held(state: GameState, seatId: number): Map<number, boolean> {
    return new Map(missionsOf(state, seatId).map(({ city, mission }) => [city.id, missionIsOpen(state, mission)]));
  }

  return {
    poll(state, seatId): MissionNews[] {
      const told = toldBySeat.get(seatId);
      toldBySeat.set(seatId, held(state, seatId));
      if (told === undefined) return [];
      const news: MissionNews[] = [];
      for (const { city, mission } of missionsOf(state, seatId)) {
        const open = missionIsOpen(state, mission);
        const was = told.get(city.id);
        if (was === open) continue;
        const left = missionTurnsLeft(state, mission);
        news.push({
          town: city.name,
          cell: { col: city.col, row: city.row },
          text: open
            ? `Your mission in ${city.name} is open. It presses your religion on the town.`
            : `Your preacher reached ${city.name}. The mission opens in ${left} ${left === 1 ? 'turn' : 'turns'}.`,
        });
      }
      return news;
    },
    baseline(state, seatId): void {
      toldBySeat.set(seatId, held(state, seatId));
    },
    reset(): void {
      toldBySeat.clear();
    },
  };
}

// --- charters ------------------------------------------------------------------

/**
 * The line a drafted charter announces (Scientific batch S10): the technology
 * it opened is now open for research. One toast and one chronicle line, and
 * the click opens the star chart on the node (`openTech`).
 *
 * The second sentence is what makes a charter technology different from any
 * other, and it is said exactly: two seats may draft the same charter
 * (reading 20), so it is "an empire with this charter", not "only you".
 * Research does not change on the pick; what the player is aiming at goes on.
 */
export function charterOpenedText(tech: TechId): string {
  return `${techDef(tech).name} is open for research. Only an empire with this charter may research it.`;
}

/**
 * The watcher behind the charter toast: which charter technologies a seat has
 * newly drafted since it was last asked.
 *
 * The sighting watcher's shape (`createSightingWatcher`) and its reasons. A
 * draft is answered on the offer card, and the command that takes the card
 * (`chooseOrder`) names an index, not a card, so the news is read off the seat
 * afterwards rather than off the command: `Player.charteredTechs` grows by
 * presence and never shrinks, so a technology in it that this seat was not told
 * about is the news. A seat sitting down is baselined silently, so a loaded
 * game or a seat change does not announce charters drafted long ago.
 *
 * Arrays in the charter rows' order, never a set's order, so two technologies
 * opened at once are announced in the same order every time.
 */
interface CharterWatcher {
  /** The charter technologies this seat drafted since the last poll or baseline. */
  poll(state: GameState, seatId: number): TechId[];
  /** Files everything this seat holds as told, and says nothing. */
  baseline(state: GameState, seatId: number): void;
  /** Forgets every seat. A new game, or a loaded one. */
  reset(): void;
}

export function createCharterWatcher(): CharterWatcher {
  const toldBySeat = new Map<number, TechId[]>();

  function held(state: GameState, seatId: number): TechId[] {
    const player = playerById(state, seatId);
    if (player === undefined) return [];
    return CHARTER_TECH_IDS.filter((id) => player.charteredTechs.includes(id));
  }

  return {
    poll(state, seatId): TechId[] {
      const now = held(state, seatId);
      const told = toldBySeat.get(seatId);
      toldBySeat.set(seatId, now);
      // A seat never baselined has told nothing yet and is announced nothing:
      // the first reading is its baseline. Only `controls.ts` polls, and it
      // baselines every seat it sits down at before it polls.
      if (told === undefined) return [];
      return now.filter((id) => !told.includes(id));
    },
    baseline(state, seatId): void {
      toldBySeat.set(seatId, held(state, seatId));
    },
    reset(): void {
      toldBySeat.clear();
    },
  };
}

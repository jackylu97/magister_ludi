/**
 * The tutorial — the guide that walks a new player through their first turns,
 * and the one-time notes that arrive later as the game opens up.
 *
 * The user's ask of 2026-08-30: *"walk new players through the major mechanics
 * and explain the bead system"*. What that turns into here is **two layers over
 * one table of prose**:
 *
 *   1. **The opening sequence** — eleven steps, linear, from "select your
 *      settler" to "end the turn". A parchment coach card sits beside a highlighted
 *      element with the rest of the screen dimmed, and an *action* step is
 *      advanced by the player's own deed rather than by a button. Nobody is ever
 *      told to press Next to found a city. Every step carries a small Skip link,
 *      which ends the sequence for the current game only: the next new game
 *      walks through it again (the user's ruling of 2026-10-16).
 *   2. **The triggered notes** — one card each, shown once ever, the first time
 *      the thing they are about happens: the first draft, the first ruin, the
 *      first forecast, the first caravan, the first bead. They have no
 *      spotlight, take one button, and are dismissed by Escape.
 *
 * It lives entirely in the interface
 * ----------------------------------
 * Nothing here imports `src/sim/`, and there is a source-reading pin in
 * `test/ui/tutorial.test.ts` that keeps it that way. The tutorial never issues a
 * command, never inspects a `GameState` and is not in a save: a save is
 * `{config, log}` and replays, and a guide that had written itself into one
 * would be a guide that changed what a seed produces. What it knows arrives as
 * plain **signals** — "a `foundCity` command was accepted", "a settler is
 * selected", "an offer opened" — pushed at it from `main.ts`'s commit funnel and
 * from the sites where the overlays open. That is also why the trigger is never
 * a timer and never a poll: every one of them is a moment the interface already
 * has.
 *
 * Progress lives in `localStorage` and nowhere else
 * ------------------------------------------------
 * One key, one small object: whether the tutorial is on, how far the sequence
 * got, and which notes have been seen. Storage arrives as an interface with two
 * methods rather than as `window.localStorage`, so a private window, a blocked
 * origin and the test suite all take the same path — a throwing store loses the
 * memory between sessions and costs nothing else (`saves.ts`' bargain, one
 * scale down).
 *
 * Split for a suite with no jsdom
 * -------------------------------
 * Everything that can be *quietly* wrong is pure and lives above
 * `createTutorial`: the prose tables, the advance reducer (`nextStep`), which
 * note a signal raises (`tipFor`), the memory round-trip, and where the card is
 * placed against its anchor (`placeCard`). Drawing the result is a dozen
 * `append` calls that fail loudly or not at all — `confirmCard.ts` made the same
 * split for the same reason.
 *
 * The voice is `compendiumText.ts`'s
 * ----------------------------------
 * Hard rule 7. Plain words a first-time player already owns; no identifier ever
 * reaches the screen; a number appears only where the number *is* the rule.
 * There is one such number: how many beads open the Magnum Opus. It is read from
 * `data/beads.json` (`BEAD_THRESHOLD` below) and written in words by
 * `numberWords` (`numberWords.ts`), never typed into the copy. Every string a
 * player reads is in the two tables at the top of this file, so the copy can be
 * edited without reading a line of the machinery. `test/ui/guideCopy.test.ts`
 * checks that no line names a retired system and that the bead count comes from
 * data.
 */

import beadsJson from '../../data/beads.json';
import { numberWords } from './numberWords';
import './tutorial.css';

// --- the figures -------------------------------------------------------------

/**
 * How many beads an empire must hold before it may begin the Magnum Opus.
 *
 * This is the same `rules.threshold` row that `BEAD_RULES.threshold` reads in
 * `src/sim/beadData.ts`, and the simulation's build check enforces it. It is read
 * from the data file directly because this module imports nothing from
 * `src/sim/` (pinned in `test/ui/tutorial.test.ts`). Reading one number from a
 * data file cannot change the game, which is what that pin protects. The
 * pamphlet reads the figure through here too, and `test/ui/guideCopy.test.ts`
 * checks it against `BEAD_RULES.threshold`.
 */
export const BEAD_THRESHOLD: number = beadsJson.rules.threshold;

/** "seven beads": the threshold as the copy says it. */
const THRESHOLD_BEADS = `${numberWords(BEAD_THRESHOLD)} beads`;

// --- the tables --------------------------------------------------------------

/**
 * What advances a step.
 *
 * `next` is the informational step's button; the other three are the player's
 * own deed — an order the reducer accepted, a piece picked up, or a screen
 * opening, which is the one kind of deed that is not a command (opening the star
 * chart changes nothing about the world). A step that names a command names it as a plain string, because this
 * module has no business importing the reducer's discriminant — the pin that
 * keeps `src/sim` out of here is worth more than the two characters of type
 * safety, and the step table is asserted against the real command names by the
 * test rather than by the compiler.
 */
type StepAdvance =
  | { kind: 'next' }
  | { kind: 'command'; command: string }
  | { kind: 'select'; unit: string }
  | { kind: 'event'; event: string };

interface TutorialStep {
  /** Stable, and the key the memory records as satisfied. */
  id: string;
  /**
   * A **CSS selector** for the element the spotlight cuts out and the card sits
   * beside, or `null`.
   *
   * A selector rather than an id (2026-08-30, the user's note about the meters):
   * the two things this guide most wants to ring are a *pair* of chips inside a
   * strip that also holds the six yield figures, and that pair has a wrapper of
   * its own but no id. Ringing the strip rings the yields with them, which says
   * the wrong thing; ringing `.civ-meters` rings exactly happiness and authority,
   * because that wrapper's only children are the two of them. A selector also
   * keeps the whole change inside this file — nothing in `topBar.ts` had to grow
   * an id for the guide's benefit.
   */
  anchor: string | null;
  /**
   * A thing **on the board** to ring instead, named for the host to find.
   *
   * The user's note of 2026-08-30: the settler step should ring the settler, not
   * a panel. A hex is not an element, so the step names *what* ("settler") and
   * `TutorialOptions.boardAnchor` answers *where* — that is the whole of the
   * split, and it is what keeps this module free of both the rules (which piece
   * is a settler) and the renderer (where a hex lands on screen). It wins over
   * `anchor` when it answers, and falls back to it when it does not: a piece
   * scrolled off screen has no ring, and the card still has somewhere to be.
   */
  board?: string;
  /**
   * Where the card goes when a full-window screen is up.
   *
   * `'corner'` is the star chart's step (the user, 2026-08-30): the chart fills
   * the viewport, so there is no element to sit beside and every star on it is
   * something the player is being asked to click. The card takes the bottom-left
   * — the one corner the chart's own furniture leaves alone, its close button
   * being top-right and its head top-left — and shrinks while it is there.
   */
  place?: 'corner';
  /** Display face, one line. */
  title: string;
  /** Sans body. One paragraph — a step nobody reads is a step that ran long. */
  body: string;
  advance: StepAdvance;
}

/**
 * The opening sequence, in order.
 *
 * Eleven steps, and the shape of them is the argument: the eight that ask for a
 * deed (`select`, `command`, and the star chart's two `event`s) have **no Next
 * button at all**, so the only way past one is to do the thing. The three that
 * merely explain something have nothing to do and take the button. The Skip
 * link (`SKIP_LABEL`) is on every one of them.
 */
export const STEPS: readonly TutorialStep[] = [
  {
    id: 'welcome',
    // The bead figure in the top bar's left group (batch SS2b; it was on the
    // Standings tab until the tabs left the bar). It opens the Bead Race; the
    // standings and the Abacus are behind the Standings mark in the corner
    // panel, which the body names.
    anchor: '.topbar-bank.is-beads',
    title: 'Welcome',
    body:
      'You lead a small people. Settle cities, learn ideas, and earn beads, mostly by meeting the goals each new age sets. Your beads are counted here, in the top bar. The Standings mark at the foot of the panel in the top left shows every empire\'s score, and from there the Abacus, where each empire\'s beads sit on a rod. A full rod opens the game\'s final project, and finishing that project wins.',
    advance: { kind: 'next' },
  },
  {
    id: 'select',
    anchor: '#unit-panel',
    board: 'settler',
    title: 'Select your settler',
    body:
      'Left-click the settler on the board — the wagon. Its panel opens on the right. Every unit gets its orders from that panel.',
    advance: { kind: 'select', unit: 'settler' },
  },
  {
    id: 'found',
    anchor: '#unit-panel',
    title: 'Found your capital',
    body:
      'Press Found City. The wagon becomes your capital and starts working the land around it. Grass and fresh water are best — a town away from water grows slowly until it builds an aqueduct — but don\'t overthink it: settling now beats searching for the perfect spot. While the settler is selected, the land is tinted by its water (the key is at the bottom right), and corner ticks mark the sites we recommend. Point at one to read why.',
    advance: { kind: 'command', command: 'foundCity' },
  },
  {
    id: 'openChart',
    // The corner panel's research line (batch SS2b): it opens the tree in one
    // click, open card or shut, so the ring stays on it.
    anchor: '#hud-research',
    title: 'Open the technology tree',
    // "A tree with nodes", never the chart's own theatre (the pamphlet audit,
    // 2026-09-03): a first-time player has not learned that the stars *are* the
    // technologies, so the three tree steps describe the thing, not the drawing.
    body:
      'Your empire\'s banner is at the top left. Beside it is what you are researching: click that line to open the technology tree. Every idea you can learn is a node on the tree, and the lines between nodes show which ideas need which.',
    advance: { kind: 'event', event: 'techChartOpened' },
  },
  {
    id: 'research',
    anchor: null,
    place: 'corner',
    title: 'Pick something to learn',
    body:
      'Click any node on the tree to start learning it. A node further along needs the earlier ones first. Hold Shift and click to queue several. Technologies unlock new units, buildings, and improvements.',
    advance: { kind: 'command', command: 'chooseResearch' },
  },
  {
    id: 'closeChart',
    anchor: '#tech-close',
    place: 'corner',
    title: 'Close the tree',
    body:
      'Press Escape, or the cross in the corner, to close the tree. The blue bar beside your banner now shows how far along your research is, and the number above it is the turns left.',
    advance: { kind: 'event', event: 'techChartClosed' },
  },
  {
    id: 'build',
    // The work rail, not the mode's whole-viewport container (2026-09-03: the
    // city screen became the full-screen mode and '#city-panel' stopped being
    // a place a card can point at).
    anchor: '.city-rail.is-right',
    title: 'Give the city something to build',
    body:
      'Click your city to open it, and pick something to build. A warrior for safety, a scout to explore, or a worker to improve your land are all good first choices.',
    advance: { kind: 'command', command: 'setCityProduction' },
  },
  {
    id: 'move',
    anchor: null,
    board: 'mover',
    title: 'Move your starting unit',
    body:
      'Your other unit is the scout, standing on your new city. Select it, then right-click a faraway hex to send it exploring — it keeps walking by itself each turn. The map stays dark until one of your units sees it. While a scout or a soldier is selected, corner ticks mark ruins and camps worth a visit.',
    advance: { kind: 'command', command: 'moveUnit' },
  },
  {
    id: 'endTurn',
    anchor: '#end-turn',
    title: 'End the turn',
    body:
      'Press this when you are done. All players move at once — the world updates only when everyone has ended their turn. If something still needs your answer, this button takes you to it first.',
    advance: { kind: 'command', command: 'endTurn' },
  },
  {
    id: 'meters',
    // The two meter chips and nothing else — not the six yield figures beside
    // them, which are a different reading and were being ringed with them.
    anchor: '.civ-meters',
    title: 'Happiness and authority',
    body:
      'These two numbers limit growth. Happiness: how big your cities can get. Authority: how many cities you can hold. Going over is not fatal — it just slows you down. Hover any number in this game to see exactly where it comes from; that works almost everywhere and is the fastest way to learn.',
    advance: { kind: 'next' },
  },
  {
    id: 'close',
    anchor: null,
    title: 'The rest arrives as you reach it',
    body:
      'That is the basics. Each new mechanic explains itself the first time it appears, then leaves you alone. The question mark at the top right lists every control. The menu beside it opens the Compendium, which holds every rule in the game and the pamphlet you started with. If something looks broken, the same menu has Report a problem, which saves one file you can send us.',
    advance: { kind: 'next' },
  },
];

/**
 * The words on the Skip link that every step carries.
 *
 * They say how long a skip lasts. Skip ends the sequence for this game only, and
 * the next new game walks through it again (the user's ruling of 2026-10-16), so
 * a player who wants no tutorial at all is not misled into thinking this is the
 * switch for that. The switch is the checkbox on the landing screen.
 */
export const SKIP_LABEL = 'Skip the tutorial for this game';

/** One card of a note. A note with several is read with Next, like a leaflet. */
interface TutorialPage {
  title: string;
  body: string;
}

interface TutorialTip {
  id: string;
  /**
   * Every signal that raises this note. More than one where two moments are
   * the same lesson — the first bead and the first age to open both want the
   * Bead Race explained, and whichever comes first is the one that explains it.
   */
  triggers: readonly string[];
  pages: readonly TutorialPage[];
}

/**
 * The one-time notes, each shown at the first moment it is about.
 *
 * Order matters only for a signal that two notes claim, which nothing does
 * today; `tipFor` takes the first match and the test pins that the triggers are
 * unique across the table.
 */
export const TIPS: readonly TutorialTip[] = [
  {
    id: 'statecraft',
    triggers: ['event:statecraftOffer'],
    pages: [
      {
        title: 'A draft is ready',
        body:
          'Your culture has earned a draft: pick one of these cards. A card is a standing law, but it does nothing until you place it in one of your government\'s chairs, on the Statecraft screen. A placed card is locked in for a few turns.',
      },
    ],
  },
  {
    id: 'discovery',
    triggers: ['event:discoveryOffer'],
    pages: [
      {
        title: 'Something is waiting in the stones',
        body:
          'Your unit found something. Pick one of the rewards — this choice will not come back. The game waits until you answer.',
      },
    ],
  },
  {
    id: 'combat',
    triggers: ['event:combatForecast'],
    pages: [
      {
        title: 'Look before you strike',
        body:
          'With a unit selected, hover an enemy to preview the fight: both sides\' strength and the damage each would take. Hills and fortifying make defenders stronger. Right-click to attack when you like the odds.',
      },
    ],
  },
  {
    id: 'religion',
    triggers: ['event:religionOffer'],
    pages: [
      {
        title: 'A god to keep',
        // The augur is retired. A god now arrives on its own once enough faith
        // is saved (the faith ladder, `docs/religion-v2.md`).
        body:
          'Your faith has earned a god for your pantheon. Pick one: a god is a permanent bonus for your whole empire. Later, a prophet can found a religion on your gods, and it spreads to citizens one at a time.',
      },
    ],
  },
  {
    id: 'trader',
    triggers: ['select:trader'],
    pages: [
      {
        title: 'A caravan is a route, not a piece you steer',
        body:
          // The Start Route button left the unit panel in batch R2; a route is
          // sent from the Trade sheet, which the caravan's panel opens.
          'Do not move the caravan yourself. Press Open the trade sheet on its panel and send it between two cities — it walks there on its own, pays the destination city every turn, and builds a road as it goes.',
      },
    ],
  },
  {
    id: 'greatPerson',
    triggers: ['event:greatPersonOffer'],
    pages: [
      {
        title: 'A name the age offers you',
        body:
          'Your renown has attracted a great person. Spend them at once for a burst, or plant them on a hex as a permanent improvement — their bonus stays with you either way. Each name exists once in the whole world; hesitate and a rival may take it.',
      },
    ],
  },
  // The bead rule as it stands since batch Q1 (`docs/beads.md`, `docs/wager.md`):
  // a bead comes from a wager kept or from a grant, and from nothing else. The
  // threshold is read from data (`THRESHOLD_BEADS`), never typed here.
  {
    id: 'beads',
    triggers: ['event:bead', 'event:ageOpened'],
    pages: [
      {
        title: 'The Bead Race',
        body:
          `Beads open the way to victory. Hold ${THRESHOLD_BEADS} and you may begin the Magnum Opus, the game's final great work, and whoever finishes it wins. Every empire's beads are public, on the Abacus.`,
      },
      {
        title: 'The wager',
        body:
          'Most beads come from the wager. Each new age sets every empire the same goals: you stake one in secret, meeting any of them pays beads, and the one you staked pays more. Miss the one you staked and you take a malice, a bad card that holds one of your chairs until the next wager is judged.',
      },
      {
        title: 'Other beads',
        body:
          'A few things hand a bead over outright: finishing the last technology on the tree, and raising certain buildings. Press V to see every empire\'s beads and what still pays one. The golden bead at the end is earned only by finishing the Magnum Opus.',
      },
    ],
  },
  {
    id: 'enemy',
    triggers: ['event:enemySeen'],
    pages: [
      {
        title: 'Somebody else is out there',
        body:
          'That unit belongs to another empire. You are at peace until someone declares war — at peace their soldiers cannot enter your land, and you cannot attack them. Declaring happens on the Diplomacy screen: press W, or the Diplomacy mark on the panel at the top left. Barbarians follow no rules and attack anyone, so keep a soldier in each city.',
      },
    ],
  },
  {
    id: 'starving',
    triggers: ['event:starved'],
    pages: [
      {
        title: 'A city is going hungry',
        body:
          'This city is eating more food than it makes and will shrink if that continues. Open it and check the hexes it works — farms and fresh water fix hunger. Note: a city building a settler pauses its growth; when the settler finishes, growth resumes.',
      },
    ],
  },
  // The two meter notes — taught at the moment it hurts, not in advance (the
  // pamphlet ruling, 2026-09-03). The pamphlet gives the cursory version;
  // these fire the first time each meter actually bites. The *condition* is
  // read in `main.ts` off the meters' own folds and arrives here as an event,
  // exactly as `enemySeen` does — this table never inspects a state.
  {
    id: 'unhappy',
    triggers: ['event:happinessDeficit'],
    pages: [
      {
        title: 'Your people are unhappy',
        body:
          'Happiness has fallen below zero. Your cities grow more slowly, and each point below zero lowers your gold, science, culture and faith a little more. Luxury resources, certain buildings and cards all raise it. Hover the happiness number at the top of the screen to see what is pulling it down.',
      },
    ],
  },
  {
    id: 'overreach',
    triggers: ['event:authorityOverrun'],
    pages: [
      {
        title: 'Your authority is stretched',
        body:
          // Below zero, borders stop growing, land cannot be bought, and each
          // point lowers yields (`deficitPercent`, `src/sim/meters.ts`).
          'You hold more cities than your authority can govern. Your borders stop growing and you cannot buy land until it recovers, and each point below zero lowers your production, science and culture a little more. Certain buildings raise it, and so does entering a new age. Hover the authority number at the top of the screen for the full account.',
      },
    ],
  },
  // Three hints for things built in November 2026 that no step explains. Each
  // is raised by a signal the interface already sends. The first follows the
  // player's first build order, because the player is in the city screen then.
  {
    id: 'citizens',
    triggers: ['command:setCityProduction'],
    pages: [
      {
        title: 'The bar at the foot of the city',
        body:
          'The city chooses which hexes its citizens work. To choose for it, press Manage citizens and click a hex to pin a citizen there. Buy tiles adds land for gold, and Leave city returns you to the map.',
      },
    ],
  },
  {
    id: 'workerAdvice',
    triggers: ['select:worker'],
    pages: [
      {
        title: 'Advice for a worker',
        body:
          'Corner ticks mark the hexes we recommend this worker improves. Point at one, and the line at the bottom of the screen says what to build there and how the yields change. You can ignore the advice.',
      },
    ],
  },
  {
    id: 'healing',
    triggers: ['command:attack'],
    pages: [
      {
        title: 'Rest a hurt unit',
        body:
          'A hurt unit heals when it does not move or fight. Press Fortify until healed on its panel (the U key): it digs in, stops asking for orders, and wakes at full health or when an enemy comes into sight.',
      },
    ],
  },
];

// --- the signals -------------------------------------------------------------

/**
 * What the interface tells the tutorial. Everything else here is a fold of one
 * of these.
 *
 * `select` carries the *type* of the selected piece as a plain string, or `null`
 * for no selection, so this file never sees a `Unit`. `event` names a moment
 * rather than a command — an overlay opening, a report the reducer handed back —
 * and the names are the keys the tip table triggers on.
 */
export type TutorialSignal =
  | { kind: 'command'; command: string }
  | { kind: 'select'; unit: string | null }
  | { kind: 'event'; event: string }
  | { kind: 'next' }
  | { kind: 'skip' };

/**
 * The signal as a trigger key, or `null` for the two that are the player
 * pressing a button on the card itself.
 *
 * One function, so the step table and the tip table cannot come to disagree
 * about what a signal is called.
 */
export function signalKey(signal: TutorialSignal): string | null {
  switch (signal.kind) {
    case 'command':
      return `command:${signal.command}`;
    case 'select':
      return signal.unit === null ? null : `select:${signal.unit}`;
    case 'event':
      return `event:${signal.event}`;
    default:
      return null;
  }
}

/** The same reading of a step's advance, so `nextStep` compares two keys. */
export function advanceKey(advance: StepAdvance): string | null {
  switch (advance.kind) {
    case 'command':
      return `command:${advance.command}`;
    case 'select':
      return `select:${advance.unit}`;
    case 'event':
      return `event:${advance.event}`;
    default:
      return null;
  }
}

// --- the sequence, as a pure reducer -----------------------------------------

interface TutorialProgress {
  /** How far along `STEPS` the player is. */
  step: number;
  /**
   * True once the sequence is finished or skipped in this game. Nothing more of
   * it is shown until a new game starts it again from the first step
   * (`newGameMemory`).
   */
  done: boolean;
  /**
   * Ids of steps whose deed the player has *already* done, ahead of being asked.
   *
   * The sequence is linear but the player is not: somebody who queues a warrior
   * before choosing what to learn should not be asked to queue a second one when
   * the card catches up. A deed that matches any step from here on marks that
   * step satisfied, and the walk forward skips every satisfied step it meets.
   */
  satisfied: readonly string[];
}

export const FIRST_PROGRESS: TutorialProgress = { step: 0, done: false, satisfied: [] };

/**
 * One signal, one step of the sequence.
 *
 * Returns the **same object** when nothing moved, so a caller can compare by
 * identity and redraw only when there is something new to draw — which is what
 * keeps a card from being torn down and rebuilt on every mouse move (Entry
 * XLVII's rule, applied to the one surface that is rebuilt from a signal rather
 * than from a commit).
 */
export function nextStep(
  progress: TutorialProgress,
  signal: TutorialSignal,
  steps: readonly TutorialStep[] = STEPS,
): TutorialProgress {
  if (progress.done) return progress;
  if (signal.kind === 'skip') return { ...progress, done: true };

  const current = steps[progress.step];
  if (current === undefined) return { ...progress, done: true };

  // `next` is the card's own button and belongs to the step in hand alone — a
  // press must never satisfy some later step that happens to be informational.
  if (signal.kind === 'next') {
    if (current.advance.kind !== 'next') return progress;
    return walk(progress, progress.step + 1, progress.satisfied, steps);
  }

  const key = signalKey(signal);
  if (key === null) return progress;

  const matched: string[] = [];
  for (let i = progress.step; i < steps.length; i += 1) {
    const step = steps[i];
    if (step !== undefined && advanceKey(step.advance) === key) matched.push(step.id);
  }
  if (matched.length === 0) return progress;

  const satisfied = [...progress.satisfied];
  for (const id of matched) if (!satisfied.includes(id)) satisfied.push(id);
  const from = matched.includes(current.id) ? progress.step + 1 : progress.step;
  return walk(progress, from, satisfied, steps);
}

/** Forward over any step whose deed is already done, then answer. */
function walk(
  progress: TutorialProgress,
  from: number,
  satisfied: readonly string[],
  steps: readonly TutorialStep[],
): TutorialProgress {
  let index = from;
  for (;;) {
    const step = steps[index];
    if (step === undefined || !satisfied.includes(step.id)) break;
    index += 1;
  }
  const done = index >= steps.length;
  if (index === progress.step && !done && satisfied.length === progress.satisfied.length) {
    return progress;
  }
  return { step: Math.min(index, steps.length), done, satisfied };
}

/** The step on screen right now, or `null` when the sequence is over. */
export function stepAt(
  progress: TutorialProgress,
  steps: readonly TutorialStep[] = STEPS,
): TutorialStep | null {
  if (progress.done) return null;
  return steps[progress.step] ?? null;
}

// --- the notes ---------------------------------------------------------------

/**
 * Which note this signal raises, or `null`.
 *
 * A note already seen raises nothing, which is the whole of "once ever": the
 * seen list is the state and there is no second flag saying a note is closed.
 */
export function tipFor(
  signal: TutorialSignal,
  seen: readonly string[],
  tips: readonly TutorialTip[] = TIPS,
): TutorialTip | null {
  const key = signalKey(signal);
  if (key === null) return null;
  for (const tip of tips) {
    if (seen.includes(tip.id)) continue;
    if (tip.triggers.includes(key)) return tip;
  }
  return null;
}

// --- the memory --------------------------------------------------------------

/**
 * The half of the platform's `Storage` this module uses.
 *
 * Two methods, declared rather than imported, for `SaveStorage`'s reason: the
 * point is that nothing here needs a browser, and the real `localStorage`
 * satisfies it as-is.
 */
export interface TutorialStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The one key this module owns. Versioned, so a shape change starts fresh. */
export const TUTORIAL_KEY = 'magisterludi:tutorial:v1';

export interface TutorialMemory {
  /**
   * Whether the guide is wanted at all. On for a browser that has never said.
   * The player's own setting: the landing's checkbox and the menu's "Show the
   * tutorial again" change it, and Skip does not.
   */
  enabled: boolean;
  progress: TutorialProgress;
  seen: readonly string[];
}

/** What a browser that has never been here gets: the guide, from the top. */
export const FRESH_MEMORY: TutorialMemory = {
  enabled: true,
  progress: FIRST_PROGRESS,
  seen: [],
};

/**
 * The memory after one signal moves the sequence. Only the progress changes,
 * and the same object comes back when nothing moved.
 *
 * This is where Skip's rule lives (the user's ruling of 2026-10-16,
 * `docs/plans/tutorial.md` section 10). Skip marks the sequence done, which
 * hides it for the rest of this game, and leaves `enabled` alone. The guide
 * therefore stays switched on: the notes still come when their moment does, and
 * the next new game starts the sequence again from the first step. Skip used to
 * switch the whole guide off for every later game, and a press meant for the
 * button beside it lost the player the tutorial for good.
 */
export function stepMemory(memory: TutorialMemory, signal: TutorialSignal): TutorialMemory {
  const progress = nextStep(memory.progress, signal);
  return progress === memory.progress ? memory : { ...memory, progress };
}

/**
 * A new game's memory: the sequence from its first step, with the setting and
 * the notes kept.
 *
 * The sequence starts again whatever the last game did with it: finished,
 * skipped or left halfway (the user, 2026-08-30). Its progress is about one
 * game's opening turns, which settler and which capital, so carrying it into a
 * new game would drop somebody into "end the turn" on a board with no city on
 * it. This is also what makes a skip last one game. The notes are a different
 * kind of memory, one lesson each about a mechanic, learned once, so they stand;
 * `setEnabled` is where a player asking for the guide back gets those cleared
 * too.
 */
export function newGameMemory(memory: TutorialMemory): TutorialMemory {
  return { ...memory, progress: FIRST_PROGRESS };
}

/**
 * Reads the memory, tolerating everything a shelf can do to it.
 *
 * A throwing store, a missing key, a truncated write, a value from a future
 * shape — all of them come back as `FRESH_MEMORY`, because the worst thing a
 * broken tutorial memory can cost is one tutorial, and the worst thing an
 * exception here can cost is the whole page.
 */
export function readTutorialMemory(storage: TutorialStorage): TutorialMemory {
  let raw: string | null = null;
  try {
    raw = storage.getItem(TUTORIAL_KEY);
  } catch {
    return FRESH_MEMORY;
  }
  if (raw === null) return FRESH_MEMORY;
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return FRESH_MEMORY;
  }
  if (typeof parsed !== 'object' || parsed === null) return FRESH_MEMORY;
  const row = parsed as Record<string, unknown>;
  const progress = row.progress as Record<string, unknown> | undefined;
  return {
    enabled: row.enabled !== false,
    progress: {
      step: numberOr(progress?.step, 0),
      done: progress?.done === true,
      satisfied: stringsOf(progress?.satisfied),
    },
    seen: stringsOf(row.seen),
  };
}

/** Writes it back. A store that will not take it loses the memory and nothing else. */
export function writeTutorialMemory(storage: TutorialStorage, memory: TutorialMemory): void {
  try {
    storage.setItem(TUTORIAL_KEY, JSON.stringify(memory));
  } catch {
    // A private window, a blocked origin, a full shelf. The guide still runs for
    // this session; it simply will not be remembered for the next one.
  }
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : fallback;
}

function stringsOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === 'string');
}

// --- placing the card --------------------------------------------------------

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Size {
  width: number;
  height: number;
}

/** How far the card stands off its anchor, and off the window's edge. */
const CARD_GAP = 18;
const EDGE = 12;

/**
 * Where the coach card goes.
 *
 * Pure, and separated for exactly the reason `offerSpread` is: it is the half of
 * a floating card that can be silently wrong — a card half off the bottom of a
 * short window is a card whose buttons cannot be pressed — and it is a question
 * a test can ask without a browser.
 *
 * Right of the anchor, then left, then below, then above, taking the first side
 * the card fits on whole; and whatever happens the answer is clamped inside the
 * window, because a card that has nowhere to fit still has to be readable. With
 * no anchor at all it sits centred, high enough to leave the board's middle
 * clear.
 */
export function placeCard(
  anchor: Rect | null,
  card: Size,
  view: Size,
  gap: number = CARD_GAP,
): { left: number; top: number } {
  if (anchor === null) {
    return clamp(
      { left: (view.width - card.width) / 2, top: view.height * 0.24 },
      card,
      view,
    );
  }
  const right = anchor.left + anchor.width + gap;
  const left = anchor.left - gap - card.width;
  const below = anchor.top + anchor.height + gap;
  const above = anchor.top - gap - card.height;
  const midY = anchor.top + anchor.height / 2 - card.height / 2;
  const midX = anchor.left + anchor.width / 2 - card.width / 2;

  if (right + card.width + EDGE <= view.width) return clamp({ left: right, top: midY }, card, view);
  if (left >= EDGE) return clamp({ left, top: midY }, card, view);
  if (below + card.height + EDGE <= view.height) return clamp({ left: midX, top: below }, card, view);
  if (above >= EDGE) return clamp({ left: midX, top: above }, card, view);
  return clamp({ left: midX, top: midY }, card, view);
}

function clamp(at: { left: number; top: number }, card: Size, view: Size): { left: number; top: number } {
  return {
    left: Math.max(EDGE, Math.min(at.left, view.width - card.width - EDGE)),
    top: Math.max(EDGE, Math.min(at.top, view.height - card.height - EDGE)),
  };
}

/**
 * Where the card goes when a full-window screen owns the viewport.
 *
 * No anchor is involved: the screen *is* the anchor, and the only question is
 * which corner of it is free. Bottom-left, because the star chart's head sits
 * top-left, its close button top-right, and its plan strip is hidden for the
 * whole of the turn this step happens on.
 */
export function cornerCard(card: Size, view: Size): { left: number; top: number } {
  return clamp({ left: EDGE, top: view.height - card.height - EDGE }, card, view);
}

/** "Step 3 of 9" — the mono line, and the one place the sequence counts. */
export function stepCount(index: number, total: number): string {
  return `Step ${index + 1} of ${total}`;
}

// --- the surface -------------------------------------------------------------

interface TutorialOptions {
  /** Where the memory lives. `window.localStorage` in the game, a map in tests. */
  storage: TutorialStorage;
  /** Where the scrim and the card are mounted — `document.body`. */
  root: HTMLElement;
  /** Resolves a step's anchor selector. Defaults to the document's own lookup. */
  anchor?: (selector: string) => HTMLElement | null;
  /**
   * Finds a step's *board* anchor — the rectangle a named piece occupies on
   * screen right now, or `null` when there is no such piece or it is off screen.
   *
   * Optional, like every renderer-specific feature on `MapView`: under the
   * frozen 2D pipelines there is no projection, so this is simply never given
   * and every step falls back to its element anchor.
   */
  boardAnchor?: (what: string) => Rect | null;
  /** True when the viewer has asked for less motion; the highlight then rests. */
  reducedMotion?: () => boolean;
  /**
   * True while one of the turn's big pages is in front of the player or on its
   * way: the age plate, a bead or Triumph sheet, the wager or census sheet, the
   * Opus close or the standings (2026-11-18, `docs/flags.md`, "Age turn-over:
   * landed fix and three follow-ups", item 1).
   *
   * A note waits while this is true, and is drawn when it turns false. The
   * note card sits above those pages, and at the first turn-over the "Bead
   * Race" note covered the plate's numeral and name. Absent means never wait.
   */
  waitFor?: () => boolean;
}

/** How often a waiting note, or one that is up, looks again at `waitFor`. */
const NOTE_WAIT_MS = 200;

interface Tutorial {
  /** Whether the guide is wanted at all — the landing's checkbox reads this. */
  enabled(): boolean;
  /** The landing's checkbox writes it. Turning it off puts everything away. */
  setEnabled(on: boolean): void;
  /**
   * A brand new game: the opening sequence from its first step
   * (`newGameMemory`), whether the last game finished it, skipped it or left it
   * halfway. Nothing is drawn while the guide is switched off.
   */
  begin(): void;
  /**
   * A loaded game: no opening sequence, ever.
   *
   * A save carries no tutorial state (it carries `{config, log}` and nothing
   * else), so a resumed game has no way of knowing which of these steps the
   * player did forty turns ago — and walking somebody through founding their
   * capital in the middle of an empire is worse than saying nothing. The notes
   * still fire, because each of those is about a moment that is happening now.
   */
  resume(): void;
  /** From the top, notes and all. The menu's "Show the tutorial again". */
  replay(): void;
  /** Feed it. Cheap and idempotent — most signals match nothing. */
  note(signal: TutorialSignal): void;
  /**
   * Is this note still wanted?
   *
   * For a caller whose trigger costs something to detect — sweeping the board
   * for a foreign piece this seat can see — so the sweep stops happening the
   * moment the note has been read.
   */
  wantsTip(id: string): boolean;
  /** Re-places whatever is up. Called on resize and wherever the panels rebuild. */
  refresh(): void;
  /**
   * Re-projects the ring, on the renderer's own frame beat.
   *
   * `refresh`'s cheap twin, and the split is `cityBanners`': a ring hung on a
   * *hex* moves whenever the camera does, so it has to be driven by the frame
   * listener — but the card's own size cannot have changed since the last draw,
   * so this one never measures it. Measuring per frame is a forced layout per
   * frame, which is the cost the render-on-demand loop exists to avoid.
   */
  reposition(): void;
  /** Puts the card away without deciding anything. A new game, a restart. */
  close(): void;
}

/** How the tip card walks its pages; `null` when no note is up. */
interface TipShowing {
  tip: TutorialTip;
  page: number;
}

export function createTutorial(options: TutorialOptions): Tutorial {
  const { storage, root, boardAnchor } = options;
  const findAnchor =
    options.anchor ??
    ((selector: string) => root.ownerDocument.querySelector<HTMLElement>(selector));
  const reducedMotion =
    options.reducedMotion ??
    (() => {
      const view = root.ownerDocument.defaultView;
      return view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    });

  const waitFor = options.waitFor ?? (() => false);

  let memory = readTutorialMemory(storage);
  /** Whether the sequence is allowed to draw. Off until a game says otherwise. */
  let running = false;
  let tip: TipShowing | null = null;
  /** The timer of `watchTip`, or 0 when it is not looking. */
  let waitTimer = 0;

  const doc = root.ownerDocument;

  /**
   * The dimmer, and the cutout in it.
   *
   * One element rather than four panels: a huge spread on `box-shadow` paints
   * everything *outside* this box and nothing inside it, so the hole is the
   * element's own rectangle and there is no arithmetic to get wrong on a resize.
   * It never takes a pointer event, which is the rule the whole surface is built
   * on — the player can always act, and the card follows them.
   */
  const scrim = doc.createElement('div');
  scrim.className = 'tutorial-scrim';
  scrim.setAttribute('aria-hidden', 'true');
  scrim.hidden = true;

  const card = doc.createElement('aside');
  card.className = 'tutorial-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-live', 'polite');
  card.hidden = true;

  const eyebrow = doc.createElement('p');
  eyebrow.className = 'tutorial-eyebrow';
  const title = doc.createElement('h2');
  title.className = 'tutorial-title';
  const body = doc.createElement('p');
  body.className = 'tutorial-body';
  const actions = doc.createElement('div');
  actions.className = 'tutorial-actions';
  const goButton = doc.createElement('button');
  goButton.type = 'button';
  goButton.className = 'btn btn-primary tutorial-go';
  actions.append(goButton);
  // **Skip is a small text link in the card's top-right corner** (the user,
  // 2026-10-16: "it's very easy to click it on accident"). It used to be a
  // button the same size as Next, eight pixels from it, and on a step with no
  // Next it was the only button on the card. It is still a `<button>`, because
  // it acts rather than goes somewhere, so the keyboard reaches it and Enter
  // presses it; it just carries none of the `btn` look. It comes last in the
  // markup, so the keyboard reaches the primary button first, and
  // `tutorial.css` seats it beside the step counter, as far from the primary
  // button as the card allows.
  const skipLink = doc.createElement('button');
  skipLink.type = 'button';
  skipLink.className = 'tutorial-skip';
  skipLink.textContent = SKIP_LABEL;
  card.append(eyebrow, title, body, actions, skipLink);

  root.append(scrim, card);

  goButton.addEventListener('click', () => {
    if (tip !== null) {
      advanceTip();
      return;
    }
    note({ kind: 'next' });
  });
  skipLink.addEventListener('click', () => note({ kind: 'skip' }));

  /**
   * Escape dismisses a **note** and nothing else.
   *
   * Captured, and the propagation stopped, so the board's own Escape (which
   * backs out move mode, then a popover, then the selection) never sees the same
   * keystroke — a player putting a card away has not asked to drop their
   * selection. The opening sequence deliberately has no Escape: it has a Skip
   * link that says what it does, and Escape is the key people press without
   * reading.
   */
  const onKey = (event: KeyboardEvent): void => {
    // A note that is waiting behind a page is not on screen, so the key is the
    // page's: the age plate closes on Escape.
    if (event.key !== 'Escape' || tip === null || card.hidden) return;
    event.stopPropagation();
    event.preventDefault();
    closeTip();
  };
  doc.defaultView?.addEventListener('keydown', onKey, true);
  doc.defaultView?.addEventListener('resize', () => place());

  function save(): void {
    writeTutorialMemory(storage, memory);
  }

  function note(signal: TutorialSignal): void {
    if (!memory.enabled) return;

    // A note outranks the sequence: it is about a thing that is happening on
    // screen right now, where a step is about a thing the player has yet to do.
    // It is raised first and the sequence still advances underneath it, so
    // putting the note away comes back to the step the deed had already reached.
    const raised = tip === null ? tipFor(signal, memory.seen) : null;
    const previous = memory;

    // The sequence moves only while it runs in this game. Skip is one of the
    // signals that moves it: it ends this game's sequence and changes nothing
    // else (`stepMemory`), so with no sequence running there is nothing for it
    // to do.
    if (running) {
      const after = stepMemory(memory, signal);
      if (after !== memory) {
        memory = after;
        save();
      }
    }

    if (raised !== null) {
      tip = { tip: raised, page: 0 };
      memory = { ...memory, seen: [...memory.seen, raised.id] };
      save();
    }
    // A board command can send several signals. Measuring the same card again
    // forces browser layout before the first frame of the unit's move.
    if (memory !== previous || (tip !== null && waitFor() !== card.hidden)) draw();
  }

  function advanceTip(): void {
    if (tip === null) return;
    if (tip.page + 1 < tip.tip.pages.length) {
      tip = { tip: tip.tip, page: tip.page + 1 };
      draw();
      return;
    }
    closeTip();
  }

  function closeTip(): void {
    tip = null;
    stopWatch();
    draw();
  }

  /** Stops `watchTip`: there is no note left to look after. */
  function stopWatch(): void {
    if (waitTimer !== 0) doc.defaultView?.clearTimeout(waitTimer);
    waitTimer = 0;
  }

  /**
   * While a note exists, looks again a few times a second whether a page has
   * come up in front of it or gone away, and redraws only when that changed.
   *
   * A timer, because the pages that hold a note close in many ways (a button,
   * a key, the next sheet in the queue) and the note must not depend on each of
   * them remembering to say so. It runs only while a note is up or waiting,
   * and notes are rare, so an ordinary turn pays nothing. No step of the
   * opening sequence waits on it: a step still advances on a deed.
   */
  function watchTip(): void {
    const view = doc.defaultView;
    if (waitTimer !== 0 || view === null) return;
    waitTimer = view.setTimeout(() => {
      waitTimer = 0;
      if (tip === null) return;
      if (waitFor() !== card.hidden) draw();
      else watchTip();
    }, NOTE_WAIT_MS);
  }

  /** What the card should be showing, drawn from scratch. Never a partial edit. */
  function draw(): void {
    if (!memory.enabled) {
      hide();
      return;
    }
    if (tip !== null) {
      watchTip();
      // A note waits behind the turn's big pages. It stays raised, and is drawn
      // when `watchTip` finds the page gone.
      if (waitFor()) {
        hide();
        return;
      }
      const page = tip.tip.pages[tip.page];
      if (page === undefined) {
        closeTip();
        return;
      }
      card.classList.add('is-tip');
      eyebrow.textContent =
        tip.tip.pages.length > 1 ? stepCount(tip.page, tip.tip.pages.length) : 'a note';
      title.textContent = page.title;
      body.textContent = page.body;
      goButton.textContent = tip.page + 1 < tip.tip.pages.length ? 'Next' : 'Got it';
      goButton.hidden = false;
      actions.hidden = false;
      skipLink.hidden = true;
      card.hidden = false;
      scrim.hidden = true;
      place();
      return;
    }

    const step = running ? stepAt(memory.progress) : null;
    if (step === null) {
      hide();
      return;
    }
    card.classList.remove('is-tip');
    card.classList.toggle('is-corner', step.place === 'corner');
    eyebrow.textContent = stepCount(memory.progress.step, STEPS.length);
    title.textContent = step.title;
    body.textContent = step.body;
    // An action step has no button past it on purpose: the deed is the button.
    // Its row goes with it, so the card ends with the step's last sentence.
    goButton.hidden = step.advance.kind !== 'next';
    actions.hidden = goButton.hidden;
    goButton.textContent =
      memory.progress.step === STEPS.length - 1 ? 'Begin' : 'Next';
    skipLink.hidden = false;
    card.hidden = false;
    // `place` has the last word on the dimmer — it is the half that knows
    // whether there turned out to be anything to cut a hole in.
    scrim.hidden = false;
    place();
  }

  function hide(): void {
    card.hidden = true;
    scrim.hidden = true;
  }

  /**
   * Puts the scrim's hole over the step's anchor and the card beside it.
   *
   * Read fresh every time rather than remembered, because the elements this
   * points at are rebuilt constantly — the unit sheet and the city screen are
   * torn down and rebuilt on every accepted command — so a stored rectangle
   * would be a highlight one commit behind the panel it is highlighting.
   */
  /**
   * The card's own box, measured at the last draw.
   *
   * Kept rather than read per frame: `offsetWidth` forces a layout, and the
   * frame beat below runs on every frame the renderer draws. The content is the
   * only thing that changes it, so it is re-measured exactly where the content
   * is written.
   */
  let cardSize: Size = { width: 320, height: 200 };

  function place(measure = true): void {
    if (card.hidden) return;
    const view = doc.defaultView;
    if (measure) {
      cardSize = { width: card.offsetWidth || 320, height: card.offsetHeight || 200 };
    }
    const size = cardSize;
    const viewport: Size = {
      width: view?.innerWidth ?? 1280,
      height: view?.innerHeight ?? 720,
    };
    const step = tip === null && running ? stepAt(memory.progress) : null;
    const anchorId = step?.anchor ?? null;
    const anchor = anchorId === null ? null : findAnchor(anchorId);
    // The board wins where it answers. A piece is what the step is *about*, and
    // a panel that happens to be open is only ever the fallback.
    const onBoard =
      step?.board !== undefined && boardAnchor !== undefined ? boardAnchor(step.board) : null;
    const rect = onBoard ?? (anchor === null || anchor.hidden ? null : boxOf(anchor));

    if (rect === null) {
      // No hole: the shadow's spread still dims the window, and the collapsed
      // box is parked off-screen so no stray outline is drawn over the board.
      scrim.style.left = '-40px';
      scrim.style.top = '-40px';
      scrim.style.width = '0px';
      scrim.style.height = '0px';
    } else {
      scrim.style.left = `${rect.left - 6}px`;
      scrim.style.top = `${rect.top - 6}px`;
      scrim.style.width = `${rect.width + 12}px`;
      scrim.style.height = `${rect.height + 12}px`;
    }
    if (step !== null) {
      // **A corner step with nothing to ring gets no dimmer at all.** Aiming at
      // a star is the one step where a dim would obscure the very thing being
      // pointed at; folding the chart away is its opposite — the chart's work is
      // done, so it dims with a hole cut over the one control left to press.
      scrim.hidden = step.place === 'corner' && rect === null;
      // And a hole over a *screen* has to be drawn on top of it: the chart owns
      // z 40, and the scrim sits under the HUD's cards otherwise.
      scrim.classList.toggle('is-over', step.place === 'corner');
    }
    scrim.classList.toggle('has-hole', rect !== null);
    // A piece is round and a button is not: the cutout takes the shape of the
    // thing it is ringing, or the ring reads as a box drawn over the board.
    scrim.classList.toggle('is-round', onBoard !== null);
    scrim.classList.toggle('is-still', reducedMotion());

    const at =
      step?.place === 'corner' ? cornerCard(size, viewport) : placeCard(rect, size, viewport);
    card.style.left = `${at.left}px`;
    card.style.top = `${at.top}px`;
  }

  function boxOf(element: HTMLElement): Rect | null {
    const box = element.getBoundingClientRect?.();
    if (!box || (box.width === 0 && box.height === 0)) return null;
    return { left: box.left, top: box.top, width: box.width, height: box.height };
  }

  return {
    enabled: () => memory.enabled,
    setEnabled(on) {
      // Off and on again is a player asking for the guide back, and the notes go
      // with it: somebody who switched it off, played, and switched it on has
      // said they want to be told things, and half the table already marked seen
      // would leave them told almost nothing. Ticking a box that was already
      // ticked changes nothing at all.
      const rekindled = on && !memory.enabled;
      memory = rekindled
        ? { enabled: true, progress: FIRST_PROGRESS, seen: [] }
        : { ...memory, enabled: on };
      save();
      if (!on) {
        tip = null;
        stopWatch();
        running = false;
      }
      draw();
    },
    begin() {
      // **A new game restarts the sequence**, and a skip in the last game does
      // not carry over. The reasons are on `newGameMemory`.
      memory = newGameMemory(memory);
      save();
      running = memory.enabled;
      draw();
    },
    resume() {
      running = false;
      draw();
    },
    replay() {
      memory = { enabled: true, progress: FIRST_PROGRESS, seen: [] };
      save();
      tip = null;
      stopWatch();
      running = true;
      draw();
    },
    note,
    wantsTip(id) {
      return memory.enabled && tip === null && !memory.seen.includes(id);
    },
    refresh: () => place(true),
    reposition: () => place(false),
    close() {
      tip = null;
      stopWatch();
      running = false;
      hide();
    },
  };
}

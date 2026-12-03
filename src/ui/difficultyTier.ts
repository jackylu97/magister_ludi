/**
 * The difficulty tier, as the interface shows it.
 *
 * The rules are `data/difficulty.json`, read through `DIFFICULTY_RULES`
 * (`src/sim/difficulty.ts`). A tier includes every rule of the tiers below it,
 * so a game at tier 3 has the rules of tiers 1, 2 and 3.
 *
 * This module has four parts:
 * - the readings (`tierRules`, `tierName`, `tierLine`), which every surface
 *   uses: the setup screen, the game menu, the Load sheet, the ending screen
 *   and the problem report;
 * - the ladder (`tierLadder`), what the world step's control shows at a tier;
 * - the memory (`readTier`, `writeTier`), one key in the same storage handle
 *   the tutorial and the pamphlet use;
 * - the control (`createTierChooser`), D of the new game mock-ups
 *   (`docs/flags.md`, "New game and the leader sheet: the second pass is
 *   approved", 2026-12-02): two arrows, the tier's name, a track with one mark
 *   for each tier, what the tier adds, and the tiers below it.
 *
 * Each data row owns its full and short descriptions. Placeholders read the
 * row's numbers; `normalRarity` reads the standard Order odds. Adding a rule
 * description needs no UI edit. The tests require words for every data row.
 *
 * **Any number of tiers.** The ladder and the control read the data sheet and
 * nothing else, so a sheet with twenty tiers draws twenty marks and lists
 * nineteen tiers below the top one with no edit here. All tiers are open (the
 * user, 2026-12-02: no unlock rule was asked for).
 */

import { DIFFICULTY_RULES, MAX_DIFFICULTY_TIER, isDifficultyTier } from '../sim/difficulty';
import { STATECRAFT } from '../sim/statecraftData';
import type { GameConfig } from '../sim/state';

/** The highest tier the data holds. The chooser has one step for each tier from 0 to this. */
export const TOP_TIER = MAX_DIFFICULTY_TIER;

/** The tier a new game uses when the player has chosen nothing. */
export const DEFAULT_TIER = 0;

/** One rule of the ladder, with its sentence. */
export interface TierRule {
  /** The tier that adds this rule. */
  tier: number;
  /** The row's key in `data/difficulty.json`. */
  key: string;
  text: string;
  /** A short form of the sentence, for the game menu's narrow list. */
  short: string;
}

/** Resolve numeric placeholders from the same data that drives the rules. */
function ruleWords(template: string, row: object): string {
  const values = { ...row, normalRarity: STATECRAFT.rarityOdds };
  return template.replace(/\{([\w.]+)\}/g, (_match, path: string) => {
    let value: unknown = values;
    for (const key of path.split('.')) {
      value = typeof value === 'object' && value !== null
        ? (value as Record<string, unknown>)[key] : undefined;
    }
    if (typeof value !== 'number') throw new Error(`Unknown difficulty value: ${path}`);
    return String(value);
  });
}

/** `rivalGrowthAndProduction` to "Rival growth and production", for a row with no sentence. */
function keyWords(key: string): string {
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Holds a tier inside the ladder. A value that is not a tier becomes the default. */
export function clampTier(value: unknown): number {
  const tier = typeof value === 'number' ? Math.round(value) : NaN;
  if (!Number.isFinite(tier)) return DEFAULT_TIER;
  return Math.max(0, Math.min(TOP_TIER, tier));
}

/**
 * A sheet of difficulty rules: `data/difficulty.json`'s shape. Each row names
 * the tier that adds it and carries its own sentence and short form, with
 * placeholders for the row's numbers.
 */
export type DifficultySheet = Readonly<Record<string, { tier: number; text?: string; short?: string }>>;

/** Every rule of a sheet, lowest tier first. */
function allRules(sheet: DifficultySheet = DIFFICULTY_RULES as DifficultySheet): TierRule[] {
  const rows = sheet;
  return Object.entries(rows)
    .map(([key, row]) => {
      const text = row.text === undefined ? keyWords(key) : ruleWords(row.text, row);
      const short = row.short === undefined ? text : ruleWords(row.short, row);
      return { tier: row.tier, key, text, short };
    })
    .sort((a, b) => a.tier - b.tier);
}

/** The rules in force at a tier: every rule from tier 1 to this tier. Tier 0 has none. */
export function tierRules(tier: number): TierRule[] {
  const at = clampTier(tier);
  return allRules().filter((rule) => rule.tier <= at);
}

/** Whether the data row has a sentence of its own. The test reads this. */
export function ruleHasWords(key: string): boolean {
  const row = (DIFFICULTY_RULES as Record<string, { text?: string; short?: string }>)[key];
  return Boolean(row?.text && row.short);
}

/** "Normal" for tier 0, "Tier 3" for the others. */
export function tierName(tier: number): string {
  const at = clampTier(tier);
  return at === 0 ? 'Normal' : `Tier ${at}`;
}

/** "Tier 0 · Normal" or "Tier 3": the one line the menu, the ending and the report print. */
export function tierLine(tier: number): string {
  const at = clampTier(tier);
  return at === 0 ? 'Tier 0 · Normal' : `Tier ${at}`;
}

/** The sentence under the chooser that says how much is in force. */
export function tierCountLine(tier: number): string {
  const count = tierRules(tier).length;
  if (count === 0) return 'The standard rules';
  return count === 1 ? '1 rule in force' : `${count} rules in force`;
}

/** The one line the rule list shows at tier 0. */
export const NO_RULES_LINE = 'No added rules.';

/**
 * "played on Tier 3": the short line of the Opus close's ending page. Tier 0
 * has no line there, so the standard game's page is as it was.
 */
export function playedOnLine(tier: number): string | null {
  const at = clampTier(tier);
  return at === 0 ? null : `played on ${tierLine(at)}`;
}

/**
 * The tier of a game, from its state or its config. A missing tier is tier 0:
 * a save from before the tiers has none.
 */
export function tierOf(source: { tier?: number }): number {
  return clampTier(source.tier ?? 0);
}

/**
 * The part of a new game's config that the chooser writes.
 *
 * Tier 0 writes no key. A missing tier and tier 0 use the same rules, so the
 * default game's config stays the same as it was before the tiers.
 */
export function tierConfig(tier: number): Pick<GameConfig, 'tier'> {
  const at = clampTier(tier);
  return at === 0 ? {} : { tier: at };
}

// --- the memory ---------------------------------------------------------------

/** The storage the memory needs. The save storage handle fits it. */
export interface TierStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The one key this module owns. Versioned, so a change of shape starts fresh. */
export const TIER_KEY = 'magisterludi:tier:v1';

/** The tier this browser used last. Storage that fails, or a bad value, reads as the default. */
export function readTier(storage: TierStorage): number {
  try {
    const raw = storage.getItem(TIER_KEY);
    if (raw === null) return DEFAULT_TIER;
    const parsed: unknown = JSON.parse(raw);
    const tier =
      typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>).tier : undefined;
    return isDifficultyTier(tier) ? tier : DEFAULT_TIER;
  } catch {
    return DEFAULT_TIER;
  }
}

/** Remembers the tier. If the storage refuses, the next visit opens on the default. */
export function writeTier(storage: TierStorage, tier: number): void {
  try {
    storage.setItem(TIER_KEY, JSON.stringify({ tier: clampTier(tier) }));
  } catch {
    // A private window or a full store. Nothing else depends on this key.
  }
}

// --- the drawing ----------------------------------------------------------------

/**
 * Writes a rule's sentence into an element, with each figure in the counted
 * face (`.tier-figure`: tabular mono), as the design language asks.
 */
export function setRuleText(target: HTMLElement, text: string): void {
  target.replaceChildren();
  for (const part of text.split(/(\+?\d+%?(?: \/ \d+)*)/)) {
    if (part === '') continue;
    if (/^\+?\d/.test(part)) {
      const figure = document.createElement('span');
      figure.className = 'tier-figure';
      figure.textContent = part;
      target.append(figure);
    } else {
      target.append(document.createTextNode(part));
    }
  }
}

/**
 * Fills a list element with the rules in force at a tier, one line each. The
 * rule the tier itself adds carries `is-newest` and the word "new".
 *
 * Two forms:
 * - `full` (the setup screen): the whole sentence. At tier 0 the list holds
 *   one quiet line, `NO_RULES_LINE`.
 * - `short` (the game menu): the short form on one line. Each row is a
 *   `<details>`, so a press or Enter on it opens the full sentence beneath.
 */
export function drawTierRules(list: HTMLElement, tier: number, form: 'full' | 'short' = 'full'): void {
  const at = clampTier(tier);
  list.replaceChildren();
  const rules = tierRules(at);
  if (rules.length === 0 && form === 'full') {
    const none = document.createElement('li');
    none.className = 'tier-rule-none';
    none.textContent = NO_RULES_LINE;
    list.append(none);
    return;
  }
  for (const rule of rules) {
    const row = document.createElement('li');
    row.className = rule.tier === at ? 'tier-rule is-newest' : 'tier-rule';
    const step = document.createElement('span');
    step.className = 'tier-rule-step';
    step.textContent = String(rule.tier);
    step.setAttribute('aria-label', `Tier ${rule.tier}`);
    const words = document.createElement('span');
    words.className = 'tier-rule-words';
    if (form === 'short') {
      const more = document.createElement('details');
      more.className = 'tier-rule-more';
      const short = document.createElement('summary');
      setRuleText(short, rule.short);
      const full = document.createElement('p');
      full.className = 'tier-rule-full';
      setRuleText(full, rule.text);
      more.append(short, full);
      words.append(more);
    } else {
      setRuleText(words, rule.text);
    }
    row.append(step, words);
    if (rule.tier === at && form === 'full') {
      const mark = document.createElement('span');
      mark.className = 'tier-rule-new';
      mark.textContent = 'new';
      row.append(mark);
    }
    list.append(row);
  }
}

// --- the ladder -----------------------------------------------------------------

/** The control's words. The user approved them with the mock-ups (2026-12-02). */
export const TIER_LADDER_WORDS = {
  adds: (name: string): string => `${name} adds`,
  below: 'With every tier below it',
  standard: 'The standard rules. No added rules.',
  easier: 'Easier',
  harder: 'Harder',
  of: (at: number, top: number): string => `${at} / ${top}`,
} as const;

/** One mark of the track: a tier below the chosen one, the chosen one, or one above it. */
export type TierMark = 'below' | 'chosen' | 'above';

/** What the difficulty control shows at one tier. */
export interface TierLadder {
  /** The chosen tier, held inside the sheet's ladder. */
  tier: number;
  /** The highest tier the sheet has. */
  top: number;
  /** "Normal" or "Tier 3". */
  name: string;
  /** One mark for each tier from 0 to `top`. */
  marks: TierMark[];
  /** "Tier 3 adds", or "Normal" at tier 0. */
  addsLabel: string;
  /** The chosen tier's own rule, in full; the standard rules' line at tier 0. */
  adds: string;
  /** Every tier below the chosen one, highest first, with its short form. */
  below: { tier: number; short: string }[];
}

/** "Normal" for tier 0 and "Tier 3" above it, for any sheet's tier. */
function ladderName(tier: number): string {
  return tier === 0 ? tierName(0) : `Tier ${tier}`;
}

/**
 * **The ladder at a tier**, read off a data sheet: `data/difficulty.json`
 * through `src/sim/difficulty.ts` by default. A tier adds its own rule and keeps
 * the rules of every tier below it, so the control shows the chosen tier's rule
 * in full and the lower tiers in their short form.
 */
export function tierLadder(tier: number, sheet: DifficultySheet = DIFFICULTY_RULES as DifficultySheet): TierLadder {
  const rules = allRules(sheet);
  const top = Math.max(0, ...rules.map((rule) => rule.tier));
  const asked = typeof tier === 'number' && Number.isFinite(tier) ? Math.round(tier) : 0;
  const at = Math.max(0, Math.min(top, asked));
  const own = rules.filter((rule) => rule.tier === at);
  return {
    tier: at,
    top,
    name: ladderName(at),
    marks: Array.from({ length: top + 1 }, (_, step): TierMark => (step === at ? 'chosen' : step < at ? 'below' : 'above')),
    addsLabel: at === 0 ? ladderName(0) : TIER_LADDER_WORDS.adds(ladderName(at)),
    adds: at === 0 ? TIER_LADDER_WORDS.standard : own.map((rule) => rule.text).join(' '),
    below: rules
      .filter((rule) => rule.tier > 0 && rule.tier < at)
      .sort((a, b) => b.tier - a.tier)
      .map((rule) => ({ tier: rule.tier, short: rule.short })),
  };
}

// --- the control ------------------------------------------------------------------

/** The control on the world step. */
export interface TierChooser {
  /** The chosen tier. What `currentConfig` reads. */
  readonly tier: number;
  set(tier: number): void;
}

interface TierChooserOptions {
  /** The empty element the control is built into. */
  root: HTMLElement;
  storage: TierStorage;
  /** The sheet to read. `data/difficulty.json` unless a test or the gallery passes another. */
  sheet?: DifficultySheet;
  onChange?: (tier: number) => void;
}

/**
 * **The difficulty control** (D of the mock-ups): two arrows, the tier's name,
 * a track with one mark for each tier, "Tier 3 adds" and its rule, and the
 * tiers below it in their short form. The list of lower tiers scrolls inside
 * itself when it is long, so the step keeps its size at twenty tiers.
 *
 * The track is a slider for the keyboard: the arrow keys move one tier, and
 * Home and End go to the two ends. A press on a mark chooses that tier. The
 * control opens on the tier this browser used last and remembers each change.
 */
export function createTierChooser(options: TierChooserOptions): TierChooser {
  const { root, storage } = options;
  const sheet = options.sheet ?? (DIFFICULTY_RULES as DifficultySheet);
  let chosen = tierLadder(readTier(storage), sheet).tier;

  root.replaceChildren();
  root.classList.add('tier-control');
  const top = document.createElement('div');
  top.className = 'tier-top';
  const easier = document.createElement('button');
  easier.type = 'button';
  easier.className = 'tier-arrow';
  easier.textContent = '‹';
  easier.setAttribute('aria-label', TIER_LADDER_WORDS.easier);
  const name = document.createElement('span');
  name.className = 'tier-current';
  name.setAttribute('aria-live', 'polite');
  const harder = document.createElement('button');
  harder.type = 'button';
  harder.className = 'tier-arrow';
  harder.textContent = '›';
  harder.setAttribute('aria-label', TIER_LADDER_WORDS.harder);
  const track = document.createElement('div');
  track.className = 'tier-track';
  track.setAttribute('role', 'slider');
  track.tabIndex = 0;
  const of = document.createElement('span');
  of.className = 'tier-of';
  top.append(easier, name, harder, track, of);

  const adds = document.createElement('div');
  adds.className = 'tier-adds';
  const addsLabel = document.createElement('p');
  addsLabel.className = 'tier-adds-label';
  const addsText = document.createElement('p');
  addsText.className = 'tier-adds-text';
  adds.append(addsLabel, addsText);

  const lower = document.createElement('div');
  lower.className = 'tier-lower';
  const lowerLabel = document.createElement('p');
  lowerLabel.className = 'tier-adds-label is-quiet';
  lowerLabel.textContent = TIER_LADDER_WORDS.below;
  const below = document.createElement('ol');
  below.className = 'tier-below';
  lower.append(lowerLabel, below);
  root.append(top, adds, lower);

  const ladder0 = tierLadder(chosen, sheet);
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', String(ladder0.top));
  const marks: HTMLElement[] = [];
  for (let step = 0; step <= ladder0.top; step++) {
    const mark = document.createElement('i');
    mark.className = 'tier-mark';
    mark.title = ladderName(step);
    mark.addEventListener('click', () => set(step));
    marks.push(mark);
    track.append(mark);
  }

  function draw(): void {
    const ladder = tierLadder(chosen, sheet);
    name.textContent = ladder.name;
    of.textContent = TIER_LADDER_WORDS.of(ladder.tier, ladder.top);
    track.setAttribute('aria-valuenow', String(ladder.tier));
    track.setAttribute('aria-valuetext', ladder.name);
    ladder.marks.forEach((state, step) => {
      marks[step]!.className = `tier-mark is-${state}`;
    });
    easier.disabled = ladder.tier === 0;
    harder.disabled = ladder.tier === ladder.top;
    addsLabel.textContent = ladder.addsLabel;
    setRuleText(addsText, ladder.adds);
    below.replaceChildren();
    for (const rule of ladder.below) {
      const row = document.createElement('li');
      const step = document.createElement('b');
      step.className = 'tier-below-step';
      step.textContent = String(rule.tier);
      step.setAttribute('aria-label', ladderName(rule.tier));
      const words = document.createElement('span');
      setRuleText(words, rule.short);
      row.append(step, words);
      below.append(row);
    }
    lower.hidden = ladder.below.length === 0;
  }

  function set(tier: number): void {
    const next = tierLadder(tier, sheet).tier;
    if (next === chosen) return;
    chosen = next;
    writeTier(storage, chosen);
    draw();
    options.onChange?.(chosen);
  }

  easier.addEventListener('click', () => set(chosen - 1));
  harder.addEventListener('click', () => set(chosen + 1));
  track.addEventListener('keydown', (event) => {
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = chosen + 1;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = chosen - 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = ladder0.top;
    if (next === null) return;
    // The page under the landing scrolls on these keys.
    event.preventDefault();
    set(next);
  });

  draw();

  return {
    get tier(): number {
      return chosen;
    },
    set,
  };
}

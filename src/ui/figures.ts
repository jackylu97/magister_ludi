/**
 * The voices this interface writes numbers in.
 *
 * Two conventions, both of them house rules from `docs/design-specimen.html`,
 * and both of them the kind of thing that goes quietly wrong when each surface
 * keeps its own copy.
 *
 * One glyph per yield
 * -------------------
 * Costs used to read `40h`, which is a unit of measure this game names nowhere
 * else. The top bar's yield strip, a city's build buttons, a tech node's unlock
 * lines and the hover cards over all three write production as `⚙` — one glyph
 * for one yield, so a cost on a button and a rate on the bar are visibly the
 * same currency. The table lives here because it had begun to live in three
 * places at once (the city panel had a `HAMMER`, the star chart had a `HAMMER`
 * *and* a table of five, the research card had a `BEAKER`), and three lists of
 * the same five things drift apart in exactly the way two lists of the same
 * units would — which is the argument `unitData.ts` makes for keeping `glyph`
 * beside the rules.
 *
 * A signed figure, and a modifier's glyphs
 * ----------------------------------------
 * Milestone 10 put the same two sentences on three surfaces — the top bar's
 * meter chips, their hover cards, and the city panel's modifier lines — and they
 * are here for the third time for the reason above: `+6` / `−2` uses the true
 * minus sign rather than a hyphen because every figure in this interface is set
 * in mono and tabular, and `⚙🔬🎭 −10%` says a modifier in the same five glyphs
 * the yields themselves are written in.
 *
 * An em dash, never an infinity
 * -----------------------------
 * `turnsToFill` answers `null` when a city makes no hammers or an empire makes
 * no science, and that answer is *unknowable*, not large. Every surface prints
 * it as `—`. The alternative is whatever `Math.ceil(n / 0)` prints, and an
 * `Infinity` on a build button is a data error wearing the costume of a number.
 */

import type { MeterId } from '../sim/meters';
import type { ProjectPayout } from '../sim/projectData';
import type { TechAge } from '../sim/techData';
import { TILE_YIELD_KEYS, type TileYield } from '../sim/terrainData';
import { roundYield } from '../sim/yieldFormat';

/** The six yields, in the order the city panel's chip row lists them. */
export type YieldKey = 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';

/**
 * The six glyphs, as **text**.
 *
 * These are no longer what the interface *shows*. The drawn art landed (Lucide's
 * carrot, gear, flask, notes and flame; Tabler's money bag — see
 * `src/art/yieldMarks.ts`), and every visible yield glyph in the HUD is now a
 * masked element printed by `src/ui/yieldMark.ts`. What this table does is
 * *compose*: a figure is still assembled as a string here and in the panels
 * above, and the printer swaps each of these characters for its drawing on the
 * way into the DOM. Nothing about composition changed, which is why forty call
 * sites did not have to.
 *
 * So the table stays, in two roles, and both are deliberate:
 *
 *   the token   what a composed figure carries so the printer can find it.
 *               `40⚙` is how a cost is written down; whether it is *shown* as an
 *               emoji or as a drawing is the printer's business.
 *   the text    the register below — every surface where a figure has to be a
 *               string and cannot hold an element:
 *                 · a `title` attribute (the platform builds that tooltip;
 *                   `unitPanel.ts`'s improvement rows and the star chart's
 *                   research card both quote a yield in one)
 *                 · an `aria-label` and any announce string — the top bar's
 *                   chips, the tile readout's rows, the meter chips
 *                 · a `NotificationEntry.text`, which is a *record* replayed
 *                   into the log and read aloud; the toast draws the glyph in
 *                   it, the string itself keeps the character
 *               A surface on that list is text on purpose. Everything else
 *               prints through `setYieldText` and a reader sees a drawing.
 */
export const YIELD_GLYPH: Record<YieldKey, string> = {
  food: '🌾',
  production: '⚙',
  gold: '💰',
  science: '🔬',
  culture: '🎭',
  // A votive candle. The last of the six with no better text stand-in, and it is
  // only ever read aloud or shown in a tooltip now — the flame the board and the
  // panels draw is `yieldMarks.faith`.
  faith: '🕯',
};

/**
 * The word behind each glyph, for the surfaces that have to *say* a yield: a
 * chip's accessible label, a hover card's heading. Beside the glyphs for the
 * reason the glyphs are here at all — one table, so a strip that reads "food"
 * aloud and a card headed "food" cannot come to disagree.
 */
export const YIELD_NAME: Record<YieldKey, string> = {
  food: 'food',
  production: 'production',
  gold: 'gold',
  science: 'science',
  culture: 'culture',
  faith: 'faith',
};

/**
 * The two **meters**, as text, in the register `YIELD_GLYPH` keeps for the six
 * yields — and here beside them for the reason this whole file exists.
 *
 * They lived in `topBar.ts`, privately, for as long as a meter glyph was a
 * thing exactly one surface drew: `☺`/`⚜` sat alone on a chip beside a word.
 * The card stamp ended that (user, 2026-09-03 — "we should have happiness and
 * authority be yields that appear in the preview numbers, its confusing when
 * they aren't shown"): a card's own meter line is now **composed into a figure**
 * — `+4☺`, printed beside `+2🔬` in the same sentence — which is precisely the
 * job `YIELD_GLYPH` does for the six, and a second private table one module over
 * is the drift this file was written to end.
 *
 * Same two roles as the yields', and the same seam: the *token* a composed
 * figure carries so `yieldMark.ts` can find it and swap in the drawing
 * (`meterMarkNode`), and the *text* for every surface that must be a string —
 * the chips' own native tooltips, an `aria-label`, an announce line.
 *
 * No longer placeholders: `src/art/meterMarks.ts` draws a face and a stamp, and
 * these two characters are what survives where a mask cannot go.
 */
export const METER_GLYPH: Record<MeterId, string> = {
  happiness: '☺',
  authority: '⚜',
};

/**
 * **Renown each turn as a figure's mark** in the text register (stage 8 of the
 * Council and In play board; the user, 2026-11-19: "card's printed face yes").
 * A card stamp composes it after the yields and the meters (`+2` and this), and
 * `yieldMark.ts` draws it as the laurel (`renownMarkNode`), as the plates do.
 *
 * A **private-use character**, and on purpose: nothing else in the game prints
 * it, so drawing it as the laurel changes no other text. The top bar's `✦` and
 * the Compendium's fleurons are used elsewhere and are left alone. A string
 * surface that draws no marks would show it as an empty box, so it is only ever
 * composed into a figure the stamp prints through `setYieldText` or
 * `yieldTextWriter`; the live line and labels say "renown" in words.
 */
export const RENOWN_FIGURE_GLYPH = '\u{E001}';

/** The meters' glyphs and renown's, by key: every glyph `yieldMark.ts` draws as a meter-like mark. */
export const METER_MARK_GLYPH: Record<MeterId | 'renown', string> = { ...METER_GLYPH, renown: RENOWN_FIGURE_GLYPH };

/**
 * A sentence a yield's hover card ends with, for a yield that needs an
 * explanation rather than a breakdown.
 *
 * **Empty, and that is the point.** It held one entry — faith's "the faithful
 * gather, their purpose comes later" — for as long as the pool had no sink, and
 * that entry's own docblock promised it would *go away* rather than be reworded
 * the day something spent it. Religion v1 (ledger Entry XXVIII) is that day:
 * augurs are bought with faith, so a card explaining that the pool does nothing
 * would now be the lie of omission it was written to prevent.
 *
 * The table stays because the *shape* is right and cost nothing to keep: the
 * next yield that needs a sentence rather than a breakdown gets one here.
 */
export const YIELD_NOTE: Partial<Record<YieldKey, string>> = {};

/** Production, the one a cost is quoted in — named for how often it is read. */
/**
 * The three banks a repeating project may pay into, in this interface's glyphs
 * and in words.
 *
 * `src/sim` may not know what a UI draws, so `projectRate` (`projectData.ts`)
 * takes the marks as an argument and these are the tables that supply them.
 * Typed as `Record<keyof ProjectPayout, …>`, so a fourth bank added to that
 * shape is a compile error here rather than a rate label that silently drops a
 * figure — and they live beside `YIELD_GLYPH` for its own reason: the city
 * panel and the star chart both quote a project's rate, and two copies of the
 * same three entries is exactly the drift this file exists to end.
 *
 * The spoken table is the drawn mark's doing and it is the buildable grid's
 * existing rule: a screen reader given a yield glyph announces its Unicode name
 * before the word it decorates, so a spoken sentence is words only.
 */
export const PROJECT_GLYPHS: Record<keyof ProjectPayout, string> = {
  gold: YIELD_GLYPH.gold,
  science: YIELD_GLYPH.science,
  faith: YIELD_GLYPH.faith,
  culture: YIELD_GLYPH.culture,
};

export const PROJECT_SPOKEN: Record<keyof ProjectPayout, string> = {
  gold: ' gold',
  science: ' science',
  faith: ' faith',
  culture: ' culture',
};

export const HAMMER = YIELD_GLYPH.production;

/**
 * A turn estimate as every surface prints it: `3t`, or an em dash when the
 * answer is honestly unknowable. `0t` is a real answer and stays a number — the
 * thing is already paid for and lands at the next resolution.
 */
export function turnsLabel(turns: number | null): string {
  return turns === null ? '—' : `${turns}t`;
}

/**
 * "+6", "−2", "0" — a signed figure in the house voice.
 *
 * **A whole number since batch X** (exact yields, the user 2026-09-06: *"just
 * don't show this to the player"*). Every yield, pool, basket and price in the
 * simulation is now carried as the exact fraction it is, and this is one of the
 * two places the interface turns one back into something a player reads — so the
 * rounding rule is not this file's to invent: it is `roundYield`'s, in
 * `src/sim/yieldFormat.ts`, shared with the sim's own describers so a card's
 * printed clause and the chip above it round the same way.
 *
 * A true minus sign, never a hyphen. The two **meters** keep their tenth and
 * have their own printer below (`signedMeterFigure`) — a ledger whose lines are
 * scaled by a card's percentage is not a yield, and the rung it is closing on is
 * worth seeing.
 */
export function signedFigure(value: number): string {
  const rounded = roundYield(value);
  const body = compact(Math.abs(rounded));
  if (rounded > 0) return `+${body}`;
  if (rounded < 0) return `−${body}`;
  return '0';
}

/**
 * Religious pressure to the nearest quarter of a point. Every surface that
 * prints pressure rounds it here.
 *
 * Pressure is not a whole yield. A road presses at a quarter of a town's
 * strength (the ruling of 2026-11-27), so one road line is 0.5. The
 * whole-number rule of `signedFigure` would print it as "+1", and a line of
 * 0.25 as "+0". `roundYield` on four times the value keeps its symmetric
 * rounding and its allowance for float error.
 */
export function pressureQuarters(value: number): number {
  return roundYield(value * 4) / 4;
}

/** A quarter-point magnitude as text: "6", "0.5", "1.25". */
function quarterBody(magnitude: number): string {
  return magnitude >= 1000 ? compact(magnitude) : String(magnitude);
}

/**
 * A pressure figure, signed, with its half or quarter kept: "+6", "+0.5",
 * "+1.25", "−1.5". Nothing reads "0", never "+0".
 *
 * The town plates, the hover cards, the city panel and the Spread chart all
 * print pressure through this one function, so a road's 0.5 reads the same
 * on each of them.
 */
export function signedPressure(value: number): string {
  const quarters = pressureQuarters(value);
  if (quarters === 0) return '0';
  const body = quarterBody(Math.abs(quarters));
  return quarters > 0 ? `+${body}` : `−${body}`;
}

/** `signedPressure` with no plus sign, for a total or a bank: "6.5", "0". */
export function pressureFigure(value: number): string {
  const quarters = pressureQuarters(value);
  const body = quarterBody(Math.abs(quarters));
  return quarters < 0 ? `−${body}` : body;
}

/**
 * The voices of a change to a hex's yield that a player can see, in the
 * table's order (`TILE_YIELD_KEYS`): every voice that does not round to
 * nought, all six included.
 *
 * Batch W1 (`docs/flags.md` item (lllllll)): the worker sheet and a great
 * person's work preview printed food, production and gold only, so a Physic
 * Garden's science and a belief's faith or culture never showed.
 */
export function shownDeltaKeys(delta: Readonly<TileYield>): YieldKey[] {
  return TILE_YIELD_KEYS.filter((key) => roundYield(delta[key]) !== 0);
}

/**
 * "+1🌾 +1🕯" as text: the voices `shownDeltaKeys` keeps, each a signed
 * figure and its glyph. Empty when nothing shows. For a `title` or another
 * string; a surface that draws the marks prints the same keys through
 * `yieldFigureNodes`.
 */
export function yieldDeltaFigures(delta: Readonly<TileYield>): string {
  return shownDeltaKeys(delta)
    .map((key) => `${signedFigure(delta[key])}${YIELD_GLYPH[key]}`)
    .join(' ');
}

/**
 * A whole figure that keeps a minus sign and never wears a plus — the voice of
 * a number that is a *quantity* rather than a contribution, and that may
 * honestly land on either side of zero.
 *
 * `figure`'s sibling, and the difference between them is the only thing worth
 * saying: `figure` is a **magnitude**, so a caller that hands it a cost or a
 * strength has already decided the sign is not part of the number. The top
 * bar's chips have made no such decision. A food rate goes negative when a town
 * starves and a treasury goes negative when an empire runs on debt, and both of
 * those printed through `figure` would read as good news.
 *
 * It is here rather than in the bar because `poolFigure` below leads with a
 * bank and has the same exposure.
 */
export function netFigure(value: number): string {
  const rounded = roundYield(value);
  return rounded < 0 ? `−${compact(-rounded)}` : compact(rounded);
}

/**
 * The same voice with a tenth kept — for the **meters**, and only for them.
 *
 * `signedFigure`'s old body, split off rather than deleted when batch X made
 * every yield print whole. Happiness and authority are not yields: they are
 * ledgers whose lines are genuinely fractional — a `meterRule` card takes a
 * percentage off what a citizen demands, and a court forgives a share of what a
 * town's citizens ask for — they are
 * compared against tier *rungs* rather than spent, and the tenth-of-a-point
 * below a rung is what a player closing on one is playing around. Nobody needs
 * the fourteenth decimal place, hence the tenth.
 *
 * **The tenth is off the top bar since 2026-09-06** (the user, `docs/flags.md`
 * item z: "every figure in the top bar rounds to the nearest integer for
 * display — the yield chips and both meters"). What survives is the argument's
 * own half: a *ledger* is where the fraction can be read against a rung, so the
 * two meters' hover cards, their click-through ledgers and the authority card's
 * capacity headline still print through this pair, and the two chips print
 * through `signedFigure` with every other figure on the strip. A chip is a
 * glance; a card is the place a player goes to count.
 */
export function signedMeterFigure(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  const body = compact(Math.abs(rounded));
  if (rounded > 0) return `+${body}`;
  if (rounded < 0) return `−${body}`;
  return '0';
}

/** `signedMeterFigure`'s unsigned half — a meter's magnitude, tenth kept. */
export function meterFigure(value: number): string {
  return compact(Math.abs(Math.round(value * 10) / 10));
}

/**
 * The abbreviation past three digits (user, 2026-08-30: the top bar was
 * overflowing): a magnitude of a thousand reads `1k`, a million `1M` — one
 * decimal while the leading part is a single digit (`1.5k`, `2.4M`), a whole
 * number after (`15k`, `234k`). Below a thousand nothing changes, tenths
 * included. One helper, so `figure` and `signedFigure` cannot drift on it.
 */
function compact(magnitude: number): string {
  for (const [unit, mark] of [
    [1_000_000, 'M'],
    [1_000, 'k'],
  ] as const) {
    if (magnitude < unit) continue;
    const scaled = magnitude / unit;
    const body = scaled < 10 ? (Math.round(scaled * 10) / 10).toFixed(1).replace(/\.0$/, '') : String(Math.round(scaled));
    return `${body}${mark}`;
  }
  const rounded = Math.round(magnitude * 10) / 10;
  return rounded % 1 === 0 ? String(rounded) : rounded.toFixed(1);
}

/**
 * A plain magnitude in the same voice: `6`, `2`, `1.5k`, `2M`.
 *
 * Whole since batch X, through `roundYield` — see `signedFigure`. The `k`/`M`
 * abbreviation keeps its tenth, because `1.5k` is a *scale* rather than a
 * fraction of a point and a thousand-and-a-half beakers is what it says.
 */
export function figure(value: number): string {
  return compact(Math.abs(roundYield(value)));
}

/**
 * "132 (+4)" — a pool with its rate beside it, in parens.
 *
 * The house pattern for the one yield the empire *banks* rather than only
 * earns (`Player.gold`): the figure a purchase is checked against comes
 * first, because that is the number "can I afford this" means, and the
 * per-turn rate — the number every other yield chip shows on its own — comes
 * after it, in the signed voice, because "how am I doing" is still worth
 * answering in the same glance.
 *
 * **"24/40 (+3)" is the same grammar with a rung on it.** A pool that is filling
 * toward a *threshold* — renown against the great-person ladder — reads as the
 * pool over what it is climbing to, and then the rate, because "how close am I"
 * is one question and not two. It is an optional argument rather than a second
 * function for the reason `BANKED` is a table rather than a pair of `===`
 * tests: the two would drift on the spacing, the parens or the minus sign the
 * first time either was touched, and the whole point of this file is that a
 * figure is written one way everywhere it appears.
 */
export function poolFigure(pool: number, perTurn: number, threshold?: number): string {
  // `netFigure` and not `figure`: a treasury goes under water in a game that
  // charges maintenance, and a bank of −22 printed as a magnitude reads as
  // twenty-two coins in hand. The rate keeps its explicit `+`, because that one
  // *is* a contribution.
  const head =
    threshold === undefined ? netFigure(pool) : `${netFigure(pool)}/${netFigure(threshold)}`;
  return `${head} (${signedFigure(perTurn)})`;
}

/** "+10%", "−50%" — a percentage, same minus sign. */
export function percentFigure(percent: number): string {
  return percent > 0 ? `+${percent}%` : `−${Math.abs(percent)}%`;
}

/**
 * "2/3" — copies of a strategic resource an empire could still spend, over the
 * copies it controls.
 *
 * The same grammar `poolFigure` gives renown against its ladder, and for the
 * same reason: "how much room have I left" is one question, not two, and a
 * player reading 2/3 in the empire drawer's Supply section (the holdings rail
 * until batch UX3) and 2/3 on a build row is reading one number in one voice.
 * Which side is which is said in words by the surface (the Supply section
 * captions its list, a build row and every spoken label say "spare of"), never
 * by the figure — rule 7 keeps numbers out of prose and prose out of numbers.
 */
export function copiesFigure(spare: number, held: number): string {
  return `${figure(spare)}/${figure(held)}`;
}

/**
 * The same pair in words, for a `title` or an `aria-label`: "2 spare of 3".
 *
 * A screen reader given "2/3" says "two slash three", which is the one surface
 * a compact figure makes worse — so every call site that prints `copiesFigure`
 * carries this beside it.
 */
export function copiesWords(spare: number, held: number): string {
  return `${figure(spare)} spare of ${figure(held)}`;
}

/**
 * The Æra a thing belongs to, in the numerals the star chart uses.
 *
 * Actual Roman numerals rather than a tally of `I`s. The tally read correctly
 * for the three ages the tech tree has and broke on the great-people table,
 * which reaches the fifth: "Æra IIIII" is not a numeral, it is a count of
 * strokes. Written as a subtractive table so a sixth age costs nothing.
 *
 * It lives here, beside the other things this interface has exactly one way of
 * writing, because three surfaces now name an age — the Compendium's eyebrows,
 * the Bead Race's tables and the Beads screen's headings — and an era numeral
 * written two ways is the same failure a figure written two ways is.
 */
const ROMAN_ERA: readonly (readonly [number, string])[] = [
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

export function eraWord(age: number): string {
  return `Æra ${eraNumeralWord(age)}`;
}

/** The Roman numeral alone, "III", for a surface that sets it apart from the word. */
export function eraNumeralWord(age: number): string {
  let left = Math.max(1, Math.round(age));
  let out = '';
  for (const [value, mark] of ROMAN_ERA) {
    while (left >= value) {
      out += mark;
      left -= value;
    }
  }
  return out;
}

/**
 * The names of the four ages, as `docs/tech-tree.md` Part 1 gives them (the
 * tree pass of 2026-08-30). The star chart prints them on its bands and the age
 * plate prints them as "The Age of Empire". They live here so the two surfaces
 * read one table.
 */
export const AGE_NAMES: Readonly<Record<TechAge, string>> = {
  1: 'Omens',
  2: 'Heroes',
  3: 'Empire',
  4: 'Cathedrals',
  5: 'The Great Work',
};

/** "The Age of Empire": an age by its name. */
export function ageTitle(age: number): string {
  const name = AGE_NAMES[age as TechAge];
  return name === undefined ? eraWord(age) : `The Age of ${name}`;
}


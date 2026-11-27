/**
 * The build list's preview — a row's figure and its hover card — off the sim's
 * own fold (user, 2026-08-28: "orders + religion benefits should show in city
 * build screen … preview for barracks in the city build list should show +1
 * prod").
 *
 * `explainBuildingPreview` and `foldBuildingPreview` are the sim's (see
 * `test/sim/cities.test.ts` for the claim that the fold is exactly the true
 * difference); this suite is only about the two pure printers the panel calls
 * to turn that list into what a player reads — `previewFigures` (the row's
 * dash-or-figures total) and `previewLineText` (one hover line, the sim's
 * label with its figures appended). Neither re-derives a number: every
 * assertion below is the printer applied to a list the sim actually returned.
 *
 * No jsdom (`controls.test.ts`), so the two are exported and called directly,
 * exactly as `chipLedgerRows` is in `cityModifiers.test.ts` — the DOM half of
 * `renderBuildables`/`buildingCard` is three lines that hand a printer's
 * output to an element, and nothing about a house dash or a joined line needs
 * a document to hold still.
 */

import { describe, expect, it } from 'vitest';
import { fillPurchaseRing } from '../sim/purchaseHelpers';

import { createMap, getTileAt } from '../../src/sim/map';
import {
  foundCityAt,
} from '../../src/sim/cities';
import {
  explainBuildingPreview,
  foldBuildingPreview,
} from '../../src/sim/yields/town';
import { beliefDef } from '../../src/sim/religionData';
import {
  type City,
  type GameState,
  createUnit,
  playerById,
  bumpRevision,
} from '../../src/sim/state';
import { purchaseError } from '../../src/sim/purchase';
import { braceBody, uiSource } from './sourceHelpers';
import { resetVisibility } from '../../src/sim/visibility';
import { cityGuildInflow, dismissSpecialistError, idleCitizens } from '../../src/sim/guilds';
import { guildThreshold } from '../../src/sim/specialists';
import { figure } from '../../src/ui/figures';
import { CITIZEN_FOCUSES } from '../../src/sim/rulesData';
import { citizenFocusError } from '../../src/sim/cities';
import {
  dismissBlocker,
  focusBlocker,
  focusHint,
  focusLabel,
  guildBarText,
  previewFigures,
  previewLineText,
  specialistRow,
  specialistRowText,
  unrestCardParts,
} from '../../src/ui/cityPanel';
import { RULES } from '../../src/sim/rulesData';
import { explainPacification, foldPacification } from '../../src/sim/unrest';
import { newGame } from '../sim/newGameHelpers';

/** A two-player state on a blank, landlocked desert rectangle — `cities.test.ts`'s `flatState`. */
function flatState(width = 16, height = 12): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width, height, terrain: 'desert' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(width * height).fill(null);
  state.units = [];
  return state;
}

function plant(state: GameState, ownerId: number, col: number, row: number): City {
  const tile = getTileAt(state.map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return foundCityAt(state, ownerId, tile);
}

describe('the row figure: the fold, or the house dash', () => {
  it('is the dash while nothing wakes, and the belief’s gain the moment it does', () => {
    const state = flatState();
    const city = plant(state, 0, 8, 5);

    // No god: a barracks pays nothing of its own (`explainBuildingYield`'s
    // list is all zero), so the preview is empty and the row prints the same
    // dash `turnsLabel` prints for an unanswerable estimate.
    const before = explainBuildingPreview(state, city, 'barracks');
    expect(before).toEqual([]);
    expect(previewFigures(foldBuildingPreview(before)) || '—').toBe('—');

    // God of the Forge: "Each military building gives +2 production" (batch
    // B1) — a town line counted per military building, invisible to the
    // building's own row and visible only to this preview.
    state.players[0]!.pantheon.beliefs.push('godOfTheForge');
    bumpRevision(state);
    const after = explainBuildingPreview(state, city, 'barracks');
    const rowFigure = previewFigures(foldBuildingPreview(after)) || '—';
    expect(rowFigure).toBe('+2⚙');
  });

  it('folds to the row’s own figure when no card is in play', () => {
    const state = flatState();
    const city = plant(state, 0, 8, 5);
    // A granary pays its table figure on its own — the fold with no card in
    // play is exactly that, "the row's base figure" — on a landlocked desert
    // town its water tile-line (gated on Sailing) never fires.
    const lines = explainBuildingPreview(state, city, 'granary');
    expect(previewFigures(foldBuildingPreview(lines))).toBe('+2🌾');
  });
});

describe('the hover card: every preview line, the sim’s own label', () => {
  it('carries the extra line for the belief, and only that line', () => {
    const state = flatState();
    const city = plant(state, 0, 8, 5);
    state.players[0]!.pantheon.beliefs.push('godOfTheForge');
    bumpRevision(state);
    const lines = explainBuildingPreview(state, city, 'barracks');
    // **Re-aimed 2026-09-08 (ruling ddd — the writ).** The palace supplies six
    // authority, so a one-town empire stands on the meter's first bonus rung
    // and the empire stage multiplies the belief's new hammer: the sim appends
    // its reconciliation line, and the panel prints it. Pinned by name, and the
    // hover for it is asserted below — it is the figure-less line the contract
    // three tests down describes, because a tenth of a hammer rounds to nothing
    // at the eye while staying in the fold.
    expect(lines.map((line) => line.source).slice(1)).toEqual(['Multipliers and rounding']);

    const hover = lines.map((line) => previewLineText(line));
    expect(hover).toHaveLength(2);
    // The sim's own label, printed exactly as it labelled it, never reworded
    // or re-derived by the panel. The figures come first, as on a hex's card
    // (the user, 2026-11-27).
    expect(hover[0]).toBe(`+2⚙ ${lines[0]!.source}`);
    expect(hover[0]).toContain(beliefDef('godOfTheForge').name);
    expect(hover[1]).toBe('Multipliers and rounding');
  });

  it('prints no line at all without the belief', () => {
    const state = flatState();
    const city = plant(state, 0, 8, 5);
    expect(explainBuildingPreview(state, city, 'barracks').map((line) => previewLineText(line))).toEqual([]);
  });

  it('joins the figures and the source with one space, a figure-less line with none, and a cause after a middle dot', () => {
    // `previewPays` never lets a line worth *nothing* into the sim's list, but
    // since 2026-09-08 (ruling ddd — the writ) it does let through a line worth
    // a tenth of a hammer, which `roundYield` prints as no figure at all: the
    // barracks preview above is exactly that case. This stays stated as
    // `previewLineText`'s own contract rather than as a fixture, because the
    // branch is the formatter's and not the content's.
    expect(previewLineText({ source: 'Rounding', food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 })).toBe(
      'Rounding',
    );
    expect(
      previewLineText({ source: 'Granary', food: 3, production: 0, gold: 0, science: 0, culture: 0, faith: 0 }),
    ).toBe('+3🌾 Granary');
    expect(
      previewLineText(
        { source: 'Smithy', food: 0, production: 2, gold: 0, science: 0, culture: 0, faith: 0, hexes: 2 },
        '2 worked hexes',
      ),
    ).toBe('+2⚙ Smithy · 2 worked hexes');
  });
});

describe('the fold equals the printed total', () => {
  it('sums the same six voices `foldBuildingPreview` sums, in the same glyphs', () => {
    const state = flatState();
    const city = plant(state, 0, 8, 5);
    state.players[0]!.pantheon.beliefs.push('godOfTheForge', 'keeperOfTheHearth');
    bumpRevision(state);
    for (const id of ['barracks', 'granary', 'monument'] as const) {
      const lines = explainBuildingPreview(state, city, id);
      const fold = foldBuildingPreview(lines);
      // The row's printed figure, reconstructed from the hover's own lines by
      // hand — food/production/etc. summed the way `foldBuildingPreview`
      // sums them — must be the same string `previewFigures(fold)` prints.
      const byHand = { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
      for (const line of lines) {
        byHand.food += line.food;
        byHand.production += line.production;
        byHand.gold += line.gold;
        byHand.science += line.science;
        byHand.culture += line.culture;
        byHand.faith += line.faith;
      }
      expect(byHand).toEqual(fold);
      expect(previewFigures(fold)).toBe(previewFigures(byHand));
    }
  });
});

/**
 * The panel's arithmetic budget, read off its own source (user, 2026-08-29:
 * "the city screen is also starting to lag").
 *
 * The build list prices every row of a town — thirty-odd buildings, a dozen
 * units, the queue and the head — and every one of those prices used to be a
 * whole `foldCity`, which walks the empire twice for the two meter tiers. One
 * render was well over a hundred folds of the same town. `CityReading` is the
 * half of that fold no *row* can change, taken once in `render` and handed to
 * every estimate below it, and the arithmetic is unchanged: `test/sim/cities.
 * test.ts` pins that a quoted answer is the unquoted one for every row in the
 * game, including the two cards that narrow their hammers to one silhouette and
 * to one building category.
 *
 * Pinned by reading the source rather than by counting calls at runtime,
 * because the property is structural and the suite has no document to render a
 * panel into (module docblock): **a fold asked in a section is asked with the
 * quote, and a fold asked without one belongs to a hover card**. A hover card
 * builds one at a time, when a pointer rests on a row, and reads the sim fresh
 * for exactly that reason — see `infoCard.bind`, which takes a builder and not
 * a node. The next row loop that forgets the quote is a hundred empire sweeps
 * back, and this is what says so.
 */
describe('the build list prices rows off one quote', () => {
  const UI_SOURCE = import.meta.glob('../../src/ui/*.ts', {
    eager: true,
    query: '?raw',
    import: 'default',
  }) as Record<string, string>;

  function panelSource(): string {
    const key = Object.keys(UI_SOURCE).find((path) => path.endsWith('/cityPanel.ts'));
    expect(`cityPanel.ts readable`).toBe(
      key === undefined ? 'cityPanel.ts missing' : 'cityPanel.ts readable',
    );
    return UI_SOURCE[key!]!;
  }

  /** Every line that folds the city — the two the row loops used to pay for. */
  function foldLines(source: string): { text: string; index: number }[] {
    const lines = source.split('\n');
    const found: { text: string; index: number }[] = [];
    lines.forEach((text, index) => {
      if (/\b(turnsToBuild|explainBuildingPreview)\(/.test(text)) found.push({ text, index });
    });
    return found;
  }

  it('takes exactly one quote, in `render`', () => {
    const source = panelSource();
    // **`readCity` since batch E2** — the town's own published list, remembered
    // on `state.revision` and shared with the strip, the Ledger and the bot. The
    // claim is unchanged and is now stronger: the panel takes one reading, and
    // the reading it takes is the one everybody else is already holding.
    expect(source.match(/\breadCity\(/g) ?? []).toHaveLength(1);
    expect(source.match(/\bcityQuote\(/g) ?? []).toHaveLength(0);
    // And it is taken where the panel starts drawing, not inside a section that
    // would then be taking one per section.
    const at = source.indexOf('readCity(state, city)');
    expect(at).toBeGreaterThan(source.indexOf('// --- the whole panel'));
  });

  it('asks every section’s estimate with it, and only the hover cards without', () => {
    const source = panelSource();
    const sections = source.split('\n').findIndex((line) => line.includes('// --- sections'));
    expect(sections).toBeGreaterThan(0);
    const folds = foldLines(source);
    // Not vacuous: the list loops, the queue, the progress head and the three
    // cards are all in here.
    expect(folds.length).toBeGreaterThanOrEqual(8);
    for (const { text, index } of folds) {
      const quoted = text.includes('quote');
      const where = `${text.trim()} (line ${index + 1})`;
      expect(where).toBe(
        quoted === index > sections ? where : `${where} — a section fold must carry the quote`,
      );
    }
  });

  it('reads the percentages off the quote rather than folding them again', () => {
    // `cityYieldPercents` is `explainCity`'s own work; a panel that called it
    // beside the quote would be walking the empire's two meters a second time
    // to print the very list the quote already holds.
    expect(panelSource()).not.toMatch(/\bcityYieldPercents\(/);
    expect(panelSource()).toMatch(/quote\.percents/);
  });
});



/**
 * **The buy tag says why, in the reducer's words** — item (hhhh), the ruling
 * that made a refused purchase an ordinary afternoon rather than a rare
 * boxed-in town.
 *
 * Two halves, and neither can stand without the other. The *sentence* is the
 * simulation's, so it is asked of the simulation here — the panel prints
 * `purchaseError`'s answer and never composes one of its own, which is what
 * lets this suite check the words without a document. The *voice* is the
 * panel's, and it is read off the source for this suite's usual reason (no
 * jsdom): a tag that quietly stopped adding the class would still draw.
 */
describe('the price column carries the reducer’s answer', () => {
  /**
   * Batch UX5 (the user's A1 ruling, 2026-10-12) moved the refusal off the tag:
   * a price now reads in one of three looks (`priceCell.ts`) and the reason is a
   * line on the screen (`refusalLine.ts`). What stays the panel's half is that
   * it asks the gate through the one bridge and draws exactly what comes back.
   * The looks themselves are pinned against the real gate in
   * `test/ui/priceCell.test.ts`, and every pressable price is sent to the
   * reducer in `test/ui/cityPanelBuying.test.ts`.
   */
  it('asks the purchase gate for every cell, and draws the look it answers', () => {
    const panel = uiSource('cityPanel.ts');
    const model = braceBody(panel, 'export function buildListModel(');
    expect(model).toContain('const look = purchaseLook(state, seat, city.id, item, bank);');
    const list = braceBody(panel, 'function renderBuildables(');
    expect(list).toContain('return priceCellElement(cell.look, {');
    expect(list).toContain('onBuy: () => buy(city, item, cell.look.bank)');
    // Nothing in the panel prices a purchase or composes a refusal of its own.
    expect(panel).not.toMatch(/\bpurchaseError\(state/);
    expect(panel).not.toMatch(/\bexplainPurchaseCost\(/);
  });

  it('prints the purchase refusal when the city has no room', () => {
    // The sentence a player reads on the greyed tag when the town's own
    // garrison is standing in the slot the purchase would land on.
    const state = flatState();
    const city = plant(state, 0, 8, 5);
    playerById(state, 0)!.gold = 500;
    createUnit(state, 0, 'warrior', city.col, city.row);
    fillPurchaseRing(state, city, 'warrior');
    bumpRevision(state);

    expect(purchaseError(state, 0, city.id, { kind: 'unit', id: 'warrior' }, 'gold')).toBe(
      'This city cannot purchase without free tiles.',
    );
  });
});

/**
 * **The head item says it is waiting** — item (llll), the other half of the
 * spawn ruling and the one a player can see.
 *
 * A full bar with nothing coming off it is the one reading on this card the
 * figures cannot give: the town finished the piece and has nowhere to put it,
 * either because every hex is taken or because an army has closed the ring and a
 * completion may not spill into a siege. So the card says so.
 *
 * Two claims, and the split is `priceTag`'s above. The **condition** is the
 * simulation's — `productionAwaitingRoom`, asserted against the real reading in
 * `test/sim/spawnRoom.test.ts` — so what is left here is the panel's own half:
 * that it asks that function rather than composing a condition of its own, and
 * that the line wears the **quiet** voice. Read off the source for this suite's
 * usual reason: with no jsdom, a line that quietly went vermilion still draws.
 */
describe('the head item says when a finished piece is waiting for room', () => {
  it('asks the simulation, and never decides for itself', () => {
    const body = braceBody(uiSource('cityPanel.ts'), 'function renderProduction(');
    expect(body).toContain('const waiting = productionAwaitingRoom(getGame().state, city);');
    expect(body).toContain('if (waiting !== null) {');
    // The words name the piece the player is looking at, off the same row the
    // rest of this card prints.
    expect(body).toMatch(/`\$\{queueItemName\(item\)\} is waiting for room`/);
  });

  it('wears the quiet voice and never the wanting one', () => {
    const body = braceBody(uiSource('cityPanel.ts'), 'function renderProduction(');
    expect(body).toContain("'city-prod-waiting'");
    // The whole of the ruling in one assertion: a besieger's decision is a state
    // the board is in, not a lack this player is short of, and `.wanting` is the
    // voice reserved for the second (`test/ui/wantingVoice.test.ts`).
    expect(body).not.toContain("'wanting'");

    // And the class the line wears is a real one, in the faintest ink on the
    // card — a sentence styled by nothing would print at the panel's own weight
    // and read as an alarm.
    const css = uiSource('style.css');
    const at = css.indexOf('.city-prod-waiting {');
    expect(at).toBeGreaterThan(0);
    expect(css.slice(at, css.indexOf('}', at))).toContain('var(--ink-faint)');
  });
});

/**
 * The Specialists row (ledger Entry XLVIII), through the three printers the DOM
 * builder lays out — `previewLineText`'s split for the same reason: this suite
 * has no jsdom, and a row that is merely *wrong* throws nothing.
 */
describe('the specialists row', () => {
  function guilded(): { state: GameState; city: City } {
    const state = flatState();
    const city = plant(state, 0, 8, 5);
    city.population = 12;
    return { state, city };
  }

  it('is absent entirely until a town has a guild', () => {
    const { city } = guilded();
    // The ruling's "ignorable" as a return value: no row, rather than a row
    // saying zero on every town from turn one.
    expect(specialistRow(city)).toBeNull();
  });

  it('reads as the count and then one family at a time, in the fixed order', () => {
    const { city } = guilded();
    city.specialists.scholar = 3;
    city.specialists.merchant = 2;
    city.specialists.artist = 1;
    const parts = specialistRow(city);
    expect(parts).not.toBeNull();
    expect(specialistRowText(parts!)).toBe(
      'Specialists 6 · 3 scholars +6🔬 · 2 merchants +8💰 · 1 artist +2🎭',
    );
    // A family with nobody in it is not a part, and the order is the
    // apportionment's own.
    expect(parts!.families.map((entry) => entry.family)).toEqual([
      'scholar',
      'merchant',
      'artist',
    ]);
  });

  it('quotes the bar the phase itself compares against', () => {
    const { state, city } = guilded();
    city.specialists.scholar = 1;
    city.guildBasket = 12;
    // `guildThreshold` at one guild held, and the fold of `explainGuildInflow` —
    // no arithmetic of the panel's own.
    expect(guildBarText(state, city)).toContain(`/ ${guildThreshold(city)} `);
    expect(guildBarText(state, city)).toContain(
      `+${figure(cityGuildInflow(state, city))} renown a turn`,
    );
  });

  it('names the idle on a line of their own, and only when there are any', () => {
    const { state, city } = guilded();
    city.specialists.scholar = 1;
    const idle = idleCitizens(state, city);
    if (idle > 0) expect(guildBarText(state, city)).toContain(`${idle} idle · +`);
    else expect(guildBarText(state, city)).not.toContain(' idle · ');
  });

  it('greys Dismiss with the simulation’s own sentence', () => {
    const { state, city } = guilded();
    city.specialists.scholar = 1;
    // Available: the reducer would take it.
    expect(dismissBlocker(state, 0, city, 'scholar', false)).toBeNull();
    // And every refusal is the reducer's word for word, never a second sentence
    // composed here.
    expect(dismissBlocker(state, 0, city, 'artist', false)).toBe(
      dismissSpecialistError(state, 0, city, 'artist'),
    );
    expect(dismissBlocker(state, 1, city, 'scholar', false)).toBe(
      dismissSpecialistError(state, 1, city, 'scholar'),
    );
    // The one clause the panel adds is about the screen, not the town.
    expect(dismissBlocker(state, 0, city, 'scholar', true)).toMatch(/ended turn/);
  });
});

describe('the build list hides what can never be built (user, 2026-08-30)', () => {
  // Source-reading pins, the register's style: a row no technology can reach
  // and a wonder already claimed are *hidden*, never greyed — the greyed rows
  // are for things a player can do something about.
  // Vite's raw import rather than node:fs — the project has no node typings
  // and a source assertion is not worth a dependency (seatRoster's reason).
  const source = import.meta.glob('../../src/ui/cityPanel.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
  })['../../src/ui/cityPanel.ts'] as string;
  it('skips awaitsTech rows in every roster loop', () => {
    // The unit rows (through `unitRowShown`, which the band's "none spare" chips
    // ask too since batch UX6), the rows that are only bought, and the building
    // rows.
    const model = braceBody(source, 'export function buildListModel(');
    expect(model).toContain('if (!unitRowShown(state, city, id)) continue;');
    expect(braceBody(source, 'export function unitRowShown(')).toContain(
      'if (def.awaitsTech === true) return false;',
    );
    expect(model).toContain('if (def.awaitsTech === true) return null;');
    expect(model).toContain('if (buildingDef(id).awaitsTech === true) continue;');
  });
  it('skips a retired row in every roster loop (batch UX5: the retired augur)', () => {
    // A retired unit fails `isUnlocked`, so the unit rows never see one; the
    // rows that are only bought skip the tree on purpose and must ask.
    const model = braceBody(source, 'export function buildListModel(');
    expect(model).toContain('if (def.retired === true) return null;');
    expect(model).toContain('if (buildingDef(id).retired === true) continue;');
  });
  it('skips a wonder somebody already raised', () => {
    expect(source).toContain('wonderClaim(state, id) !== undefined) continue;');
  });
});

/**
 * The focus pane's pure half (ruled 2026-09-03): the sentence a greyed segment
 * carries, and the four words on the segments themselves.
 *
 * The DOM glue is three lines that hand these to elements and is read as source
 * in `test/ui/cityScreen.test.ts`; what is here is everything a document would
 * not have helped with — that the blocker is the *reducer's* refusal and not a
 * second opinion, and that the words are the sim's list rather than four
 * literals the panel wrote out.
 */
describe('the focus pane', () => {
  it('carries the sentence the reducer would have returned', () => {
    const state = flatState();
    const city = plant(state, 0, 8, 5);

    expect(focusBlocker(state, 0, city, false)).toBeNull();
    expect(focusBlocker(state, 0, city, false)).toBe(citizenFocusError(state, 0, city));
    // Somebody else's town, said the same way both sides of the seam.
    expect(focusBlocker(state, 1, city, false)).toBe(citizenFocusError(state, 1, city));

    // A puppet is told it is a puppet — never "you have ended turn", which is
    // what the panel's one `locked` flag would have said on its own.
    city.puppet = true;
    expect(focusBlocker(state, 0, city, true)).toBe(citizenFocusError(state, 0, city));
    expect(focusBlocker(state, 0, city, true)).toMatch(/puppet/);

    // And the clause the panel adds is about the screen, not the town.
    delete city.puppet;
    expect(focusBlocker(state, 0, city, true)).toMatch(/ended turn/);
  });

  it('names every focus the simulation offers, plainly and once', () => {
    const labels = CITIZEN_FOCUSES.map((focus) => focusLabel(focus));
    expect(labels).toEqual(['Default', 'Food', 'Production', 'Gold']);
    // Sentence case, no shouting, and a hint that says what pressing it does.
    for (const focus of CITIZEN_FOCUSES) {
      expect(focusLabel(focus)).toBe(focusLabel(focus).replace(/[A-Z]/g, (c, i: number) =>
        i === 0 ? c : c.toLowerCase(),
      ));
      expect(focusHint(focus).length).toBeGreaterThan(0);
      expect(focusHint(focus)).not.toMatch(/\d/);
    }
    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe('the unrest card (batch WC1)', () => {
  const UNREST = RULES.war.unrest;

  /** A town of seat 0's in unrest, with the wild at the table or not. */
  function restless(wild: boolean): { state: GameState; city: City } {
    const state = newGame({
      seed: 1,
      sizeName: 'duel',
      ...(wild ? { barbarians: true } : {}),
      players: [
        { name: 'A', color: '#a00', isHuman: true },
        { name: 'B', color: '#00a', isHuman: true },
      ],
    });
    state.map = createMap({ width: 16, height: 12, terrain: 'grassland' });
    resetVisibility(state);
    state.tileOwner = new Array<number | null>(16 * 12).fill(null);
    state.units = [];
    state.cities = [];
    const city = plant(state, 0, 8, 5);
    city.unrest = { target: 12, progress: 3, unguarded: 1 };
    return { state, city };
  }

  it('says nothing for a town that is not in unrest', () => {
    const state = flatState();
    const city = plant(state, 0, 8, 5);
    expect(unrestCardParts(state, city)).toBeNull();
  });

  it('prints the bar, the reasons and the turns left off the simulation', () => {
    const { state, city } = restless(true);
    const parts = unrestCardParts(state, city)!;
    const lines = explainPacification(state, city);
    expect(parts.progress).toBe(3);
    expect(parts.target).toBe(12);
    expect(parts.rate).toBe(foldPacification(lines));
    expect(parts.reasons.map((reason) => reason.label)).toEqual(lines.map((line) => line.source));
    expect(parts.turns).toBe(Math.ceil((12 - 3) / parts.rate));
    expect(parts.guarded).toBe(false);
  });

  /** Runs the body with rebels switched on at this cadence, then puts the rule back. */
  function withRebelsEvery(every: number, body: () => void): void {
    const before = UNREST.rebelEveryTurns;
    UNREST.rebelEveryTurns = every;
    try {
      body();
    } finally {
      UNREST.rebelEveryTurns = before;
    }
  }

  it('says nothing about rebels when the rules raise none, which is the default', () => {
    const { state, city } = restless(true);
    expect(UNREST.rebelEveryTurns).toBe(0);
    const parts = unrestCardParts(state, city)!;
    expect(parts.rebels).toBe(false);
    expect(parts.rebelIn).toBeNull();
    // A soldier in the gate changes neither the reasons nor the rebel lines.
    createUnit(state, 0, 'warrior', city.col, city.row);
    bumpRevision(state);
    const held = unrestCardParts(state, city)!;
    expect(held.guarded).toBe(true);
    expect(held.rebels).toBe(false);
    expect(held.reasons).toEqual(parts.reasons);
  });

  it('warns of a rebel only while the town is unguarded and would not settle first', () => {
    withRebelsEvery(3, () => {
      const { state, city } = restless(true);
      expect(unrestCardParts(state, city)!.rebels).toBe(true);
      expect(unrestCardParts(state, city)!.rebelIn).toBe(2);
      // A soldier in the gate: no rebels, and the reasons stay the same.
      createUnit(state, 0, 'warrior', city.col, city.row);
      bumpRevision(state);
      const held = unrestCardParts(state, city)!;
      expect(held.guarded).toBe(true);
      expect(held.rebelIn).toBeNull();
      expect(held.reasons).toHaveLength(1);
      // A town that settles before the next rebel is due warns of none.
      state.units = [];
      city.unrest = { target: 12, progress: 11, unguarded: 1 };
      expect(unrestCardParts(state, city)!.rebelIn).toBeNull();
    });
  });

  it('warns of no rebel in a world with no wild seat', () => {
    withRebelsEvery(3, () => {
      const { state, city } = restless(false);
      expect(unrestCardParts(state, city)!.rebels).toBe(false);
      expect(unrestCardParts(state, city)!.rebelIn).toBeNull();
    });
  });

  it('keeps every number out of its sentences', () => {
    // Rule 7: the figures are in figure spans; the prose has none.
    const body = braceBody(uiSource('cityPanel.ts'), 'function renderUnrest(');
    for (const match of body.matchAll(/'([^']*)'/g)) {
      expect(match[1]!).not.toMatch(/\d/);
    }
  });
});

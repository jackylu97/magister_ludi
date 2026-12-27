/**
 * The work rail's card for an item in the build queue and in "Add to queue"
 * (the user, 2026-11-27, `docs/flags.md`, "City panel: the build queue's hover
 * card"): where the card stands, its link to the item's Compendium entry, and
 * what a building's card says it does and would pay in this town.
 *
 * The suite has no document (`vite.config.ts`, `environment: 'node'`), so the
 * parts that decide something are pure and exported from `cityPanel.ts` and
 * asked directly: `rowCardSpot` (the place), `queueItemEntryId` (the link),
 * `buildingCardClauses` (what a building does) and `buildingPayLines` (what it
 * would pay here). The wiring of the DOM is read off the source.
 */

import { describe, expect, it } from 'vitest';

import { BUILDING_IDS, type BuildingId, buildingDef, isWonder } from '../../src/sim/buildingData';
import { foundCityAt } from '../../src/sim/cities';
import { createMap, getTileAt } from '../../src/sim/map';
import { PROJECT_IDS } from '../../src/sim/projectData';
import { type City, type GameState, bumpRevision } from '../../src/sim/state';
import { EMPIRE_BUILDING_WORDS, describeCard, stripRefs, tileConditionWords } from '../../src/sim/statecraft';
import { UNIT_TYPE_IDS, unitDef } from '../../src/sim/unitData';
import { resetVisibility } from '../../src/sim/visibility';
import { explainBuildingPreview, foldBuildingPreview, foldCity } from '../../src/sim/yields/town';
import { CITY_YIELD_KEYS } from '../../src/sim/resourceData';
import { compendiumSections } from '../../src/ui/compendium';
import {
  type PanelBox,
  buildingCardClauses,
  buildingPayLines,
  previewFigures,
  queueItemEntryId,
  rowCardSpot,
} from '../../src/ui/cityPanel';
import { braceBody, uiSource } from './sourceHelpers';
import { newGame } from '../sim/newGameHelpers';

const PANEL = uiSource('cityPanel.ts');
const BUILDING_SOURCE = (
  import.meta.glob('../../src/sim/buildingData.ts', { eager: true, query: '?raw', import: 'default' }) as Record<
    string,
    string
  >
)['../../src/sim/buildingData.ts']!;

/** A two-player state on a blank desert rectangle, as `cityPanel.test.ts` builds one. */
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

function plant(state: GameState, col: number, row: number): City {
  return foundCityAt(state, 0, getTileAt(state.map, col, row)!);
}

/** Puts a mine on tin at each hex and has the town work exactly those hexes. */
function workMines(state: GameState, city: City, cells: readonly [number, number][]): void {
  for (const [col, row] of cells) {
    const tile = getTileAt(state.map, col, row)!;
    tile.resource = 'tin';
    tile.improvement = 'mine';
  }
  city.workedTiles = cells.map(([col, row]) => ({ col, row }));
  bumpRevision(state);
}

/** Every live building row: the rows the build list and the Compendium show. */
const LIVE = BUILDING_IDS.filter((id) => buildingDef(id).retired !== true);

/** The card's "what it does" lines, as words: the refs taken out, one line each. */
function cardText(id: BuildingId): string {
  return buildingCardClauses(id)
    .map((clause) => stripRefs(clause.text))
    .join('\n');
}

describe('where the card stands', () => {
  // The city screen at 1280x720: the band over the body, the work rail at the
  // right, 360 wide (`.city-rail.is-right`), 14 from the edge.
  const frame: PanelBox = { left: 0, top: 64, right: 1280, width: 1280, height: 656 };
  const rail: PanelBox = { left: 906, top: 76, right: 1266, width: 360, height: 584 };
  const card = { width: 360, height: 300 };
  const box = (top: number): PanelBox => ({ left: 915, top, right: 1257, width: 342, height: 20 });

  /** The card's box on screen, from the frame-relative spot. */
  function cardBox(row: PanelBox): { left: number; right: number; top: number; bottom: number } {
    const spot = rowCardSpot(row, rail, frame, card, 10);
    const right = frame.right - spot.right;
    const top = frame.top + spot.top;
    return { left: right - card.width, right, top, bottom: top + card.height };
  }

  it('puts the card of a queue row at the left of the rail, level with the row', () => {
    // "Building now" and the first rows after it, at the top of the rail.
    for (const top of [96, 140, 160]) {
      const placed = cardBox(box(top));
      expect(placed.top).toBe(top);
      expect(placed.right).toBe(rail.left - 10);
    }
  });

  it('never covers the row, and stays on screen at 1280x720', () => {
    for (const top of [96, 160, 400, 640, 700]) {
      const row = box(top);
      const placed = cardBox(row);
      expect(placed.right).toBeLessThanOrEqual(row.left);
      expect(placed.left).toBeGreaterThanOrEqual(0);
      expect(placed.top).toBeGreaterThanOrEqual(frame.top);
      expect(placed.bottom).toBeLessThanOrEqual(720);
    }
  });

  it('keeps a card inside a window too narrow for it to stand beside the rail', () => {
    const narrow: PanelBox = { left: 0, top: 64, right: 600, width: 600, height: 656 };
    const thin: PanelBox = { left: 342, top: 76, right: 586, width: 244, height: 584 };
    const spot = rowCardSpot(box(100), thin, narrow, { width: 360, height: 300 }, 10);
    expect(narrow.right - spot.right - 360).toBeGreaterThanOrEqual(0);
  });

  it('uses the one rule for every item card, the queue’s and the add list’s', () => {
    const show = braceBody(PANEL, 'function showRowCard(');
    expect(show).toContain('const spot = rowCardSpot(row, rail, frame, size, ROW_CARD_GAP);');
    // The old split (a suggested row beside the list, every other row in the
    // half of the rail it was not in) is gone.
    expect(show).not.toContain('is-low');
    expect(show).not.toContain('dataset.advice');
    // The queue and "Building now" raise the same card through the same binder.
    expect(braceBody(PANEL, 'function renderQueue(')).toContain('bindRowCard(name, () => itemCard(city, item, index));');
    expect(braceBody(PANEL, 'function renderProduction(')).toContain('bindRowCard(name, () => itemCard(city, item, 0));');
  });
});

describe('the link to the Compendium', () => {
  const book = compendiumSections();
  const ids = new Set(book.flatMap((section) => section.entries.map((entry) => entry.id)));

  it('links every unit, building, wonder and project to its own entry', () => {
    for (const id of UNIT_TYPE_IDS) {
      if (unitDef(id).retired === true) continue;
      expect(ids.has(queueItemEntryId({ kind: 'unit', id })), id).toBe(true);
    }
    for (const id of LIVE) {
      const entry = queueItemEntryId({ kind: 'building', id });
      expect(entry, id).toBe(`${isWonder(id) ? 'wonder' : 'building'}:${id}`);
      expect(ids.has(entry), id).toBe(true);
    }
    for (const id of PROJECT_IDS) expect(ids.has(queueItemEntryId({ kind: 'project', id })), id).toBe(true);
  });

  it('puts the link on every item card, as a button the keyboard reaches with Tab', () => {
    expect(braceBody(PANEL, 'function itemCard(')).toContain('head.after(entryLink(item));');
    const link = braceBody(PANEL, 'function entryLink(');
    expect(link).toContain("element('button', 'city-row-card-link', 'Compendium entry ›')");
    expect(link).toContain('openKeyword(entry);');
    // Tab on a row whose card is up moves focus into the card's link, and Tab
    // on the link goes on to what follows the row.
    const bind = braceBody(PANEL, 'function bindRowCard(');
    expect(bind).toContain("rowCard.querySelector<HTMLElement>('.city-row-card-link')");
    expect(bind).toContain('link.focus({ preventScroll: true });');
    expect(braceBody(PANEL, 'function createRowCard(')).toContain('else focusAfter(anchor);');
  });

  it('lets the pointer cross from the row to an item’s card, by the star chart’s rule', () => {
    expect(braceBody(PANEL, 'function rowCardStep(')).toContain('rowCardHover = stickyStep(rowCardHover, event);');
    expect(braceBody(PANEL, 'function leaveRowCard(')).toContain("rowCardStep('leaveAnchor')");
    const css = uiSource('style.css').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).toMatch(/\n\.city-row-card\.is-linked \{\s*pointer-events: auto;/);
  });
});

describe('what a building’s card says it does', () => {
  /**
   * **The register of a building row's fields.** Every field of `BuildingDef`
   * is here, as an effect the card must print a line for, or as a fact that
   * is not an effect, with where the card or the panel says it instead. A new
   * field fails the first test below until it is put in one of the two.
   *
   * An effect's probe says which words in the card's text answer for it, read
   * off the row so a retuned figure moves with it.
   */
  const words = (n: number): string => String(Math.abs(n));
  const EFFECTS: Record<string, (id: BuildingId) => string[]> = {
    food: (id) => [`${words(buildingDef(id).food)} food`],
    production: (id) => [`${words(buildingDef(id).production)} production`],
    gold: (id) => [`${words(buildingDef(id).gold)} gold`],
    science: (id) => [`${words(buildingDef(id).science)} science`],
    culture: (id) => [`${words(buildingDef(id).culture)} culture`],
    faith: (id) => [`${words(buildingDef(id).faith ?? 0)} faith`],
    sciencePerPop: () => ['science for every citizen'],
    routeSlots: (id) => [`${words(buildingDef(id).routeSlots ?? 0)} trade route`],
    authorityCapacity: (id) => [`${words(buildingDef(id).authorityCapacity ?? 0)} authority capacity`],
    productionBonus: (id) => [`${words(buildingDef(id).productionBonus!.percent)}% production toward`],
    happiness: (id) => [`${words(buildingDef(id).happiness ?? 0)} happiness`],
    demandRelief: (id) => [`${buildingDef(id).demandRelief}% less of you`],
    cityStat: (id) => {
      const stat = buildingDef(id).cityStat!;
      return [stat.stat === 'defense' ? `${words(stat.amount)} to the city’s defence strength` : `${words(stat.amount)} to how far the city sees`];
    },
    cityHp: (id) => [`${words(buildingDef(id).cityHp ?? 0)} to how much punishment`],
    renown: (id) => {
      const renown = buildingDef(id).renown!;
      const out = [`${words(renown.perTurn)} renown per turn`];
      if ((renown.onComplete ?? 0) !== 0) out.push(`${words(renown.onComplete!)} renown the turn it is finished`);
      return out;
    },
    unitUpkeepRebate: (id) => [`costs ${buildingDef(id).unitUpkeepRebate} less gold a turn`],
    tileYields: (id) =>
      (buildingDef(id).tileYields ?? [])
        .filter((line) => line.requiresTech === undefined)
        .map((line) => `on every ${stripRefs(tileConditionWords(line.on))}`),
    // The card vocabulary's own reading of the row: its effects, its two meter
    // fields, its completion grants and its deferred halves (`describeCard`).
    effects: (id) => describeCard(id).map((clause) => stripRefs(clause.text)),
    onComplete: (id) => describeCard(id).map((clause) => stripRefs(clause.text)),
    deferred: (id) => describeCard(id).map((clause) => stripRefs(clause.text)),
    consecrated: () => ['consecration'],
    acceptsContributions: () => ['pay gold or faith toward it'],
    endsTheGame: () => ['wins the game'],
    queueFloor: (id) => [`must always hold ${buildingDef(id).queueFloor} or more`],
    faithPurchases: () => ['bought with faith'],
    purchaseDiscount: () => ['in this city'],
    healsAdjacent: () => ['healing for your units'],
    riteDurationPercent: (id) => [`last ${buildingDef(id).riteDurationPercent}% longer`],
    ritePays: () => ['a rite performed in this city pays'],
    waters: () => ['fresh water'],
    irrigates: () => ['watered as if'],
    restoresMovementOn: () => ['movement back'],
    faithBuysWonders: () => ['buy a wonder with faith'],
    purchaseOnly: () => ['never built'],
    followingOnly: () => ['keeps the faith'],
    empireBuilding: () => [stripRefs(EMPIRE_BUILDING_WORDS.entry)],
    oncePerEmpire: (id) =>
      buildingDef(id).empireBuilding === true ? [stripRefs(EMPIRE_BUILDING_WORDS.entry)] : ['can build only one'],
    note: (id) => [buildingDef(id).note!],
    wonder: () => ['stands in the whole world'],
  };
  /** The fields that are not an effect, and where the card or the panel says them instead. */
  const NOT_EFFECTS: Record<string, string> = {
    name: 'the card’s head',
    category: 'a label the trade-route rule reads; the Compendium’s Kinds row prints it',
    alsoCategory: 'a second kind cards count; the Compendium’s Kinds row prints it',
    article: 'grammar for the sentences that name the row',
    size: 'the price, printed as the card’s hammers',
    column: 'the price, printed as the card’s hammers',
    costPercent: 'the price, printed as the card’s hammers',
    awaitsTech: 'how the row opens; the refusal line says why a town cannot start it',
    requiresReligion: 'how the row opens; the refusal line says why a town cannot start it',
    requiresSite: 'how the row opens; the refusal line says why a town cannot start it',
    worldUnlockTech: 'how the row opens; the refusal line says why a town cannot start it',
    cardTech: 'how the row opens; the refusal line says why a town cannot start it',
    unlockedByCard: 'how the row opens; the Compendium’s opening line and the marker for an Order',
    unlockedByLeader: 'how the row opens; the refusal line says why a town cannot start it',
    grantedOnly: 'how the row is got; nothing queues it',
    placed: 'how the row is got; nothing queues it',
    retired: 'a row out of the game; the build list and the Compendium skip it',
    purchase: 'which bank sells it; the add row’s buy line',
    publicWork: 'a kind that cards count, with no effect of its own; the Compendium’s Kinds row',
    placeholder: 'a data flag for a stand-in row',
  };

  /** The value a row carries for a field that means "it does nothing". */
  const isEmpty = (value: unknown): boolean =>
    value === undefined || value === 0 || value === false || (Array.isArray(value) && value.length === 0);

  it('knows every field of a building row: an effect with its line, or a fact with its place', () => {
    const body = BUILDING_SOURCE.slice(BUILDING_SOURCE.indexOf('export interface BuildingDef {'));
    const fields = [...body.slice(0, body.indexOf('\n}\n')).matchAll(/^ {2}(\w+)\??:/gm)].map((match) => match[1]!);
    expect(fields.length).toBeGreaterThan(40);
    for (const field of fields) {
      expect(field in EFFECTS || field in NOT_EFFECTS, `BuildingDef.${field} is in neither list`).toBe(true);
      expect(field in EFFECTS && field in NOT_EFFECTS, `BuildingDef.${field} is in both lists`).toBe(false);
    }
    // And every key a live row carries, in case the data runs ahead of the type.
    for (const id of LIVE) {
      for (const field of Object.keys(buildingDef(id))) {
        expect(field in EFFECTS || field in NOT_EFFECTS, `${id}.${field} is in neither list`).toBe(true);
      }
    }
  });

  it('prints a line for every effect on every live building and wonder', () => {
    const missing: string[] = [];
    for (const id of LIVE) {
      const text = cardText(id);
      const def = buildingDef(id) as unknown as Record<string, unknown>;
      for (const [field, probe] of Object.entries(EFFECTS)) {
        if (isEmpty(def[field])) continue;
        for (const phrase of probe(id)) {
          if (!text.includes(phrase)) missing.push(`${id}.${field}: "${phrase}"`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('says what the Compendium says: the card’s lines are the book’s clauses for the row', () => {
    const book = compendiumSections();
    for (const id of LIVE) {
      const entry = book.flatMap((section) => section.entries).find((one) => one.id === queueItemEntryId({ kind: 'building', id }))!;
      const page = new Set(entry.clauses.map((clause) => clause.text));
      for (const clause of buildingCardClauses(id)) {
        if (clause.text.startsWith('A wonder: ')) continue;
        expect(page.has(clause.text), `${id}: ${clause.text}`).toBe(true);
      }
    }
  });

  it('gives the Colossus its trade routes, read from the row', () => {
    const slots = buildingDef('colossus').routeSlots!;
    expect(slots).toBeGreaterThan(0);
    expect(cardText('colossus')).toContain(`+${slots} trade routes for your empire`);
  });

  it('gives the Palisade, which pays no yield, its defence and its hit points', () => {
    const def = buildingDef('palisade');
    const text = cardText('palisade');
    expect(text).toContain(`+${def.cityStat!.amount} to the city’s defence strength`);
    expect(text).toContain(`+${def.cityHp} to how much punishment the city can take`);
    // No yield, so nothing in "Would add".
    const state = flatState();
    const city = plant(state, 8, 5);
    expect(buildingPayLines(state, city, 'palisade', explainBuildingPreview(state, city, 'palisade'))).toEqual([]);
  });
});

describe('what a building would pay here, with the cause of each line', () => {
  const smithy = buildingDef('smithy');
  const ground = smithy.tileYields![0]!;
  const kind = tileConditionWords(ground.on);

  it('says the Smithy pays production on each mine or quarry on a resource the town works', () => {
    const state = flatState();
    const city = plant(state, 8, 5);
    workMines(state, city, [
      [9, 5],
      [7, 5],
      [8, 6],
    ]);
    const preview = explainBuildingPreview(state, city, 'smithy');
    const lines = buildingPayLines(state, city, 'smithy', preview);
    const each = ground.add.production!;
    // The row's own flat figure, then the ground line with its cause.
    expect(lines).toContain(`+${smithy.production}⚙ Smithy`);
    expect(lines).toContain(`+${3 * each}⚙ Smithy · 3 worked ${kind.replace(/\bhex\b/, 'hexes')}`);
    expect(preview.find((line) => line.hexes !== undefined)?.hexes).toBe(3);
  });

  it('says "0 now" and the rate when the town works no such hex', () => {
    const state = flatState();
    const city = plant(state, 8, 5);
    city.workedTiles = [];
    bumpRevision(state);
    const lines = buildingPayLines(state, city, 'smithy', explainBuildingPreview(state, city, 'smithy'));
    expect(lines).toContain(`Smithy · 0 now. +${ground.add.production}⚙ for each worked ${kind}`);
  });

  it('keeps the preview’s fold equal to the town’s real change', () => {
    const state = flatState();
    const city = plant(state, 8, 5);
    workMines(state, city, [
      [9, 5],
      [7, 5],
    ]);
    const preview = explainBuildingPreview(state, city, 'smithy');
    const fold = foldBuildingPreview(preview);
    const after = foldCity(state, { ...city, buildings: [...city.buildings, 'smithy'] });
    const now = foldCity(state, city);
    for (const key of CITY_YIELD_KEYS) expect(fold[key], key).toBeCloseTo(after[key] - now[key], 9);
    // The reconciliation line, if there is one, stays small: the named lines
    // carry the change.
    const rest = preview.find((line) => line.source === 'Multipliers and rounding');
    if (rest !== undefined) for (const key of CITY_YIELD_KEYS) expect(Math.abs(rest[key]), key).toBeLessThan(1);
    expect(previewFigures(fold)).toBe(`+${smithy.production + 2 * ground.add.production!}⚙`);
  });

  it('prints the same card for an item in the queue and in the add list', () => {
    // The add list's card is the item's card with its buy lines and its advice
    // (`rowCardContent`); the queue's is the item's card. Both are `itemCard`.
    expect(braceBody(PANEL, 'function rowCardContent(')).toContain('const box = itemCard(city, item, index, built);');
    const card = braceBody(PANEL, 'function buildingCard(');
    expect(card).toContain('for (const clause of buildingCardClauses(id)) {');
    expect(card).toContain('const pays = buildingPayLines(getGame().state, city, id, preview);');
  });
});

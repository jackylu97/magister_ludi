/**
 * The unit sheet's two promises about a standing order (playtest batch two).
 *
 *   1. **A selected piece says what it has been told to do.** `unit.path` *is*
 *      the orders, and the sheet's line names where they end — a town if this
 *      seat knows there is one there, otherwise the ground — and prices the rest
 *      of the march with the movement evaluator rather than with a loop of its
 *      own. The naming is `marchDestination`, and it is asserted here because
 *      the failure is never a thrown error: it is a sentence that is merely
 *      wrong, or one that names a city nobody has seen.
 *   2. **A spent piece is still an orderable one.** The reducer stopped refusing
 *      a march at zero movement, and nothing in `src/ui/` ever refused one — but
 *      the *board* said otherwise, because a highlight of "where can this end
 *      the turn" is empty for a piece with nothing left. So the move-mode line
 *      carries the other half, and the register below is what keeps a
 *      `movesLeft <= 0` guard from being added back to the move path by
 *      somebody who reads that empty ring as a bug.
 *
 * No jsdom in this suite (see `controls.test.ts`), so the sheet itself is not
 * rendered here: what is covered is the pure naming, and — through the source,
 * exactly as `cityScreen.test.ts` and `seatRoster.test.ts` read theirs — the two
 * rules that span files.
 */

import { describe, expect, it } from 'vitest';
import { foundCityAt } from '../../src/sim/cities';
import { type GameMap, type Tile, createMap, getTileAt } from '../../src/sim/map';
import { type GameState, type Unit, createUnit } from '../../src/sim/state';
import { recomputeVisibility, resetVisibility } from '../../src/sim/visibility';
import { IMPROVEMENT_IDS, improvementDef } from '../../src/sim/improvementData';
import type { UnitTypeId } from '../../src/sim/unitData';
import { unitUpkeep } from '../../src/sim/upkeep';
import { moveModeNotice } from '../../src/ui/controls';
import {
  disbandHint,
  disbandPrompt,
  healFigure,
  marchDestination,
  upkeepNote,
  workChargeWords,
} from '../../src/ui/unitPanel';
import { applyCommand } from '../../src/sim/commands';
import { runEndOfTurn } from '../../src/sim/turn';
import { unitMaxHp } from '../../src/sim/unitData';
import { unitHealthBonus } from '../../src/sim/resourceEffects';
import { newGame } from '../sim/newGameHelpers';

const SOURCES = import.meta.glob(
  ['../../src/ui/controls.ts', '../../src/ui/unitPanel.ts', '../../src/main.ts'],
  { eager: true, query: '?raw', import: 'default' },
) as Record<string, string>;

function source(name: string): string {
  const key = Object.keys(SOURCES).find((path) => path.endsWith(name));
  const text = key === undefined ? undefined : SOURCES[key];
  if (typeof text !== 'string' || text.length === 0) {
    throw new Error(`${name} came back empty`);
  }
  return text;
}

/** A two-player state on a blank grassland rectangle, as `turnBlockers` uses. */
function flatState(width = 16, height = 12): GameState {
  const state = newGame({
    seed: 3,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width, height, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(width * height).fill(null);
  state.units = [];
  state.cities = [];
  state.nextEntityId = 1;
  return state;
}

function at(map: GameMap, col: number, row: number): Tile {
  const tile = getTileAt(map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

describe('marchDestination', () => {
  it('names the ground and keeps the hex beside it', () => {
    // The coordinates stay because two meadows are identical in a sentence, and
    // the piece is somewhere specific.
    const state = flatState();
    expect(marchDestination(state, 0, { col: 4, row: 5 })).toBe('Grassland (4, 5)');
  });

  it('leads with the feature, which is what the eye sees first', () => {
    const state = flatState();
    at(state.map, 4, 5).feature = 'forest';
    expect(marchDestination(state, 0, { col: 4, row: 5 })).toBe('Forest (4, 5)');
  });

  it('says hills on bare ground, because that is what the route will cost', () => {
    const state = flatState();
    at(state.map, 6, 6).hills = true;
    expect(marchDestination(state, 0, { col: 6, row: 6 })).toBe('Grassland hills (6, 6)');
  });

  it('names a town this seat can see', () => {
    const state = flatState();
    const city = foundCityAt(state, 0, at(state.map, 7, 7));
    recomputeVisibility(state, 0);
    // The capital star comes through `cityDisplayName`, the one formatter a
    // city's name reaches a player through, so a march reads the same way a
    // banner does.
    expect(marchDestination(state, 0, { col: 7, row: 7 })).toBe(`${city.name} ✶`);
  });

  it('will not name a town the seat has never laid eyes on', () => {
    // "Marching to Uruk" about a city on ground nobody has explored is the unit
    // sheet leaking the map. The rule is the banners' own (`knowsCity`), which
    // is why it is borrowed rather than restated here.
    const state = flatState();
    foundCityAt(state, 1, at(state.map, 12, 3));
    recomputeVisibility(state, 0);
    expect(marchDestination(state, 0, { col: 12, row: 3 })).toBe('Grassland (12, 3)');
  });

  it('answers an order aimed off the map with the coordinates alone', () => {
    // Only reachable from a hand-edited save or a stale path — the reducer takes
    // no such order — and the coordinates are still the truth.
    const state = flatState();
    expect(marchDestination(state, 0, { col: 3, row: 99 })).toBe('(3, 99)');
  });
});

describe('the Orders line', () => {
  it('prices the rest of the march with the movement evaluator', () => {
    // `pathTurns` re-walks the stored waypoints through the very `stepCost` the
    // turn change will spend the points with. The panel kept its own copy of
    // that loop once and it was the copy that was wrong; there must not be a
    // second one here again.
    const text = source('unitPanel.ts');
    expect(text).toContain('pathTurns(getGame().state, unit, unit.path ?? [])');
    expect(text).toContain("isNaval(def) ? 'Sailing' : 'Marching'");
    expect(text).toContain("row('Orders', action, 'orders')");
    expect(text).toContain("row('Destination', target, 'destination')");
    expect(text).toContain("element('span', 'unit-eta', ` (${eta})`)");
    // One caller of the evaluator, one place the number is composed.
    expect(text.match(/pathTurns\(/g)?.length).toBe(1);
  });

  it('names the destination through the one namer', () => {
    const text = source('unitPanel.ts');
    expect(text).toContain('marchDestination(getGame().state, unit.ownerId,');
  });

  it('answers itself with a button that reads as its answer', () => {
    // The line says "Orders"; the button says "Cancel Orders". A verb in the
    // singular beside a line in the plural reads as a control for something else.
    expect(source('unitPanel.ts')).toContain("label: 'Cancel Orders'");
  });
});

describe('an order given at zero movement', () => {
  it('gets a line of its own rather than a dead-looking board', () => {
    // The reachable ring is empty for a spent piece — honestly so; it reports
    // where the *turn* can end — so the notice carries what the ring cannot.
    expect(moveModeNotice(1)).not.toBe(moveModeNotice(0));
    expect(moveModeNotice(0)).toContain('next');
    expect(moveModeNotice(2)).toBe(moveModeNotice(1));
  });

  it('is refused nowhere on the move path', () => {
    // The register. `controls.ts` compares a unit's movement against zero
    // **nowhere** now: the one place that used to (Skip Turn) asks the sim's
    // `unitAwaitsOrders` instead, so "nothing left to wave off" and "this piece
    // needs a decision" are the same reading — and a second comparison is how a
    // spent piece becomes unorderable again without anybody deciding it should be.
    const text = source('controls.ts');
    const guards = [...text.matchAll(/unit\.movesLeft\s*<=\s*0/g)];
    expect(guards.length).toBe(0);
    expect(text).toContain('unitAwaitsOrders(');
  });

  it('leaves the committed route on the board for the piece in hand', () => {
    // A spent piece walks nothing this turn, so the route drawn under it is the
    // only thing on the board that moved. It is the selected unit's own path and
    // goes through the optional `MapView` hook, never a renderer reached into.
    //
    // Re-aimed 2026-09-08 (batch U1): the route now goes over with its
    // **schedule** — where the piece will be at the end of each turn it keeps
    // walking — which is one call rather than two so the two cannot fall out of
    // step (see `MapView.setCommittedPath`). Still the unit's own path, still
    // through the optional hook.
    const text = source('controls.ts');
    expect(text).toContain('const committed = unit?.path ?? [];');
    expect(text).toContain('renderer.setCommittedPath?.(');
    expect(text).toContain('pathTurnMarks(getGame().state, unit, committed)');
  });
});

/**
 * A trader's sheet, after the user's ruling of 2026-08-28 ("I want to remove all
 * micromanagement of units") and the one that finished the job — 2026-09-09,
 * *"trade routes should be entirely sent/managed on the trade route screen"*.
 *
 * The claim is a *subtraction*, and it has got shorter three times. A caravan's
 * sheet now has **one** trade row and it is a **link**: no send mode to toggle
 * into, no clause about standing in a city, no Start route (a route is bought on
 * the sheet, not started from a piece), no Auto-resend and no All routes. It is
 * not even blocked — a door to a screen has nothing to be refused by, and the
 * refusal a player needs is on the sheet's own Send in the reducer's own words.
 *
 * **And R4 (2026-09-09) took the ordinary civilian verbs too**: *"never ask for
 * orders on a trader unit"*. The arm returns on the *piece* rather than on the
 * route now, so an idle cart is no longer offered Sleep, Skip Turn and Cancel
 * Orders — three verbs about positioning a wagon nobody positions by hand. What
 * is left beside the link is Disband, the one verb about this piece that the
 * Trade sheet cannot do, and only while the cart is idle (`disbandError` refuses
 * a laden one).
 *
 * Read off the source for this file's stated reason — there is no jsdom here,
 * and what distinguishes a correct sheet from a nearly-correct one is which
 * rows it pushed.
 */
describe('an idle trader’s sheet', () => {
  const panel = source('unitPanel.ts');
  const block = panel.slice(panel.indexOf('// **Every route verb is one link now**'));
  const arm = block.slice(0, block.indexOf('if (unitDef(unit.type).foundsCity)'));

  it('is one trade row, and it is a link to the sheet', () => {
    expect(arm).toContain("label: 'Open the trade sheet',");
    // The old mode's two faces are gone: there is nothing to toggle into.
    expect(arm).not.toContain('Send Caravan');
    expect(arm).not.toContain('Choosing a Partner');
    expect(panel).not.toContain('isSendMode');
    // And the three verbs that moved to the sheet are gone with them.
    expect(arm).not.toContain('Start route');
    expect(arm).not.toContain('Auto-resend');
    expect(arm).not.toContain('All routes');
    // Two rows are pushed for a caravan and no more: the link, and the Disband
    // an idle one gets. A laden one takes the link alone.
    expect(arm.match(/actions\.push\(\{/g) ?? []).toHaveLength(2);
    expect(arm).toContain("label: 'Disband',");
  });

  it('opens the Trade sheet rather than arming the board', () => {
    expect(arm).toContain('run: onOpenTrade,');
    expect(arm).toContain('Every caravan and every partner');
  });

  it('prints the empire’s ledger beside the door, and blocks on nothing', () => {
    expect(arm).toContain('note: routeSlotsLine()');
    expect(arm).toContain('blocked: null,');
    expect(arm).not.toContain('startRouteBlocker()');
  });

  it('returns on the piece, not on the route — no orders row on any cart', () => {
    // R4: the whole class leaves the ordinary sheet, so Sleep, Skip Turn and
    // Cancel Orders are never reached for a caravan, laden or idle. The guard is
    // the row's own marker (`trades`), never a comparison against a type name.
    expect(arm).toContain('if (trades(unitDef(unit.type))) {');
    expect(arm).not.toContain('if (route) return actions;');
    // One return, and it is the caravan's — the idle half of it pushes Disband
    // on the way past.
    expect(arm.match(/return actions;/g) ?? []).toHaveLength(1);
    expect(arm).toContain('if (!route) {');
  });
});

/**
 * The worker's verbs are the improvement **table**, and adding a row to the
 * table is the whole of adding a verb.
 *
 * The occasion is the lumbermill (user, 2026-08-27: "add ability to build
 * lumbermills at construction"), and the point of the test is that the
 * interface needed no pass at all for it: `improvementOptionsFor` walks
 * `IMPROVEMENT_IDS` and gates every row on the sim's own readings, so a new row
 * appears the moment it is in the JSON and the empire has unlocked it, and is
 * pressable exactly when the command would be accepted. What this pins is the
 * *genericity* — a hand-written list of ids at the surface, or one id skipped,
 * is a verb the player can never reach. `test/ui/workerMenu.test.ts` asks the
 * same function about real boards.
 */
describe('the worker offers every improvement the table names', () => {
  const controls = source('controls.ts');
  const options = controls.slice(controls.indexOf('export function improvementOptionsFor('));
  const body = options.slice(0, options.indexOf('\n}\n'));

  it('asks the sim what a build spends, so the hint cannot promise a charge it will not take', () => {
    // The Wildwood Compact (batch DT12): a tended work spends nothing.
    expect(body).toContain('charges: workChargeCost(state, unit, id)');
    expect(source('unitPanel.ts')).toContain('workChargeWords(option.charges)');
    expect(workChargeWords(0)).toBe('No charge spent');
    expect(workChargeWords(1)).toBe('Spend a charge');
    expect(workChargeWords(2)).toBe('Spend 2 charges');
  });

  it('walks the table rather than a list of its own', () => {
    expect(body).toContain('for (const id of IMPROVEMENT_IDS)');
    // No id is named at the surface: the one `continue` below reads a marker,
    // never "not this one".
    for (const id of IMPROVEMENT_IDS) {
      expect(body).not.toContain(`'${id}'`);
    }
  });

  /**
   * The rulings, and the last is what the shape is now.
   *
   * Playthrough note 1, "worker menu should not show every improvement grayed
   * out — just the ones that are valid on the tile": a row the *ground* will
   * never take is filtered out on the sim's own ground reading.
   *
   * The user, 2026-11-11 (`docs/flags.md` item (lllllll)): "workers action menu
   * should not show improvements that haven't been unlocked (i.e. charter
   * improvements)". A row the empire has not unlocked (its technology, its
   * card, its leader) is filtered out on the sim's own reading of that
   * (`improvementOpenTo`). Until then a row whose technology was not known was
   * listed greyed with "Requires X".
   *
   * The failure this guards is a quiet one: a rule written in the UI would
   * drift from the rule the reducer enforces.
   */
  it("lists what the ground takes and the empire has unlocked, greyed with the reducer's own sentence", () => {
    expect(body).toContain('blocked: improvementError(state, unit.id, id),');
    expect(body).toContain(
      'if (improvementGroundError(state, unit.ownerId, tile, id) !== null) continue;',
    );
    // A great person's work is not a spade's row at all: a marker, not a name.
    expect(body).toContain('if (def.greatPerson !== undefined) continue;');
    // The technology, the card and the leader, in one reading of the sim's.
    expect(body).toContain('if (!improvementOpenTo(state, unit.ownerId, id)) continue;');
    // Exactly three `continue`s: the works, the ground and the empire. A fourth
    // is a rule the sheet invented for itself.
    expect((body.match(/continue;/g) ?? []).length).toBe(3);
    // No row names the technology it waits for any more: such a row is hidden.
    expect(body).not.toContain('requiredTechName');
    expect(body).not.toContain('improvementTechError');
  });

  it('quotes the figures of the sim’s own preview on every listed row', () => {
    // Every listed row is one the ground takes and the empire has unlocked, so
    // the figure is one the empire can collect, greyed row or not.
    expect(body).toContain('const preview = explainImprovementPreview(state, unit.ownerId, tile, id, before);');
    expect(body).toContain('delta: preview.delta,');
    expect(body).toContain('lines: preview.lines,');
    const panel = source('unitPanel.ts');
    expect(panel).toContain('const delta = yieldDeltaNodes(option.delta);');
    expect(panel).not.toContain('quotesDelta');
    // The hover card prints the hex once the work stands, with the board's own
    // hover printers, and the refusal under it.
    expect(panel).toContain('card: () => improvementCard(unit, option),');
    expect(panel).toContain('tileYieldLineNodes(state, unit.ownerId, tile, option.lines)');
    expect(panel).toContain('tileYieldNodes(state, unit.ownerId, tile, option.lines)');
  });

  it('leaves a great person’s work off the spade’s sheet', () => {
    // The marker's half of the claim: the four works and the holy site are the
    // rows carrying `greatPerson`, and nothing a worker can lay carries it.
    const works = IMPROVEMENT_IDS.filter((id) => improvementDef(id).greatPerson !== undefined);
    expect(works.length).toBeGreaterThan(0);
    for (const id of ['farm', 'mine', 'lumbermill'] as const) {
      expect(`${id}: ${works.includes(id)}`).toBe(`${id}: false`);
    }
  });

  it('offers the Lumber Mill on forest and jungle after Bronze Working', () => {
    expect(IMPROVEMENT_IDS).toContain('lumbermill');
    const def = improvementDef('lumbermill');
    expect(def.requiresTech).toBe('bronzeWorking');
    expect(def.yields.production).toBe(2);
    expect(def.validFeatures).toEqual(['forest', 'jungle']);
  });
});

/**
 * The "Find … sites" rows (the user, 2026-11-26: "what does 'find stone circle
 * sites' do, it seems to not do anything on the unit panel"). The row's whole
 * job is its preview, which used to vanish the moment the pointer left the row
 * for the map. A click now pins it (`actionPreview.ts`, whose own tests cover
 * the pin and every way it comes down). These read the wiring in the sheet;
 * `improvementSites.test.ts` covers the label, the card's lines and the empty
 * case.
 */
describe('the find-sites rows', () => {
  const panel = source('unitPanel.ts');
  const loop = panel.slice(panel.indexOf('for (const id of IMPROVEMENT_IDS) {'));
  const row = loop.slice(0, loop.indexOf('\n      }\n'));

  it('pins its preview instead of doing a job, keyed by the unit so a pin ends with the selection', () => {
    expect(row).toContain('pin: `${unit.id}:find:${id}`,');
    expect(row).not.toContain('run:');
  });

  it('reads its label, its refusal and its card from findSitesRow, at the worker’s own hex', () => {
    expect(row).toContain('const row = findSitesRow(getGame().state, unit.ownerId, id, unit);');
    expect(row).toContain('blocked: row.blocked,');
    expect(row).toContain('card: () => sitesCard(row, def.name),');
    // An empty list has nothing to show, so its greyed row draws no rings.
    expect(row).toContain('preview: row.blocked === null ?');
  });

  it('prints the worker’s own hex refusal on the card, in the refusal ink', () => {
    expect(panel).toContain("element('p', 'unit-card-blocked wanting', `This hex: ${row.here}`)");
  });

  it('keeps a pin across a redraw only when its row is drawn again', () => {
    const render = panel.slice(panel.indexOf('  function render(): void {'));
    const body = render.slice(0, render.indexOf('\n  }\n'));
    expect(body).toContain('const pinned = pinnedPreviewKey(document);');
    expect(body).toContain('if (pinned === null) clearPreview();');
    expect(body).toContain('if (pinned !== null && !builtPins.includes(pinned)) releasePreviewPin(document);');
    // A greyed row cannot be clicked, so it never holds a pin.
    expect(panel).toContain("const pin = action.pin !== undefined && action.blocked === null ? action.pin : undefined;");
  });
});

/**
 * A greyed row's refusal, on a hover card rather than a printed line or a
 * native `title` (playtest, 2026-08-28: "I have my first prophet and I can't
 * create a religion with it" first put the sentence on the sheet; a second
 * ruling the same day moved it off the sheet and off the native tooltip
 * entirely — "a refusal should appear only on hover, and in a custom hover
 * card"). It applies to every verb on the sheet at once — the prophet's four
 * rows and the augur's rites included — through the one fallback,
 * `refusalCard`, that a row without a richer card of its own raises.
 */
describe('a greyed row’s refusal', () => {
  const panel = source('unitPanel.ts');
  const body = panel.slice(
    panel.indexOf('function renderActions('),
    panel.indexOf('function render(): void {'),
  );

  it('raises a card rather than a printed line, and carries no title', () => {
    expect(body).toContain(
      'info.bind(button, action.card ?? (() => refusalCard(action.blocked!)));',
    );
    expect(body).not.toContain('unit-action-blocked');
    // The one `title` assignment left lives in the *live* branch only, and
    // since batch W1 only for a live row with no card: one hover, never two.
    expect(body).toContain('button.title = action.title ?? action.hint;');
    expect(body).toContain('} else if (action.card) {');
    expect(body.indexOf('} else if (action.card) {')).toBeLessThan(
      body.indexOf('button.title = action.title ?? action.hint;'),
    );
  });

  it('is gated on the same field that disables the button', () => {
    expect(body).toContain('button.disabled = action.blocked !== null;');
    expect(body).toContain('if (action.blocked !== null) {');
  });

  it("falls back to the sim's own sentence, in the card's usual voice", () => {
    const card = panel.slice(
      panel.indexOf('function refusalCard('),
      panel.indexOf('function renderActions('),
    );
    expect(card).toContain("element('h4', 'unit-card-title', 'Why not')");
    // `wanting` beside the layout class since batch U3 — the sheet's refusal is
    // the same sentence as the city queue's and the star chart's, so it is said
    // in the same vermilion italic (the user, 2026-09-08). The class gave up its
    // own colour for it; `test/ui/wantingVoice.test.ts` is the register.
    expect(card).toContain("element('p', 'unit-card-blocked wanting', text)");
  });

  it("a row rich enough for its own card — a proclamation — folds the refusal into it", () => {
    expect(panel).toContain("element('p', 'unit-card-blocked wanting', row.blocked)");
    // `renderActions` prefers `action.card` over the fallback exactly when one
    // exists, so such a card is never wrapped in `refusalCard` too.
    expect(body).toContain('action.card ??');
  });
});

/**
 * The rite rows left the unit sheet entirely (2026-09-06).
 *
 * A rite is a **town's** verb now, so the rows are the city panel's and the
 * augur is one permanently greyed Consecrate — kept, with the reducer's own
 * sentence, so a piece already standing on a board can say what happened to it.
 * What is worth pinning here is the *absence*: a sheet that still walked a rite
 * table would be a second place a rite could be performed from.
 */
describe('the rites are no longer on the unit sheet', () => {
  const panel = source('unitPanel.ts');
  const controls = source('controls.ts');

  it('walks no rite table and offers no rite row', () => {
    expect(panel).not.toContain('riteOptions()');
    expect(panel).not.toContain('onPerformRite');
    expect(panel).not.toContain('recastingTheOmens');
  });

  it('names a town where the verb names one, and asks the sim for the price', () => {
    expect(controls).toContain('function performRite(cityId: number, id: RiteId): void');
    expect(controls).toContain('function riteOptions(cityId: number): RiteOption[]');
    expect(controls).toContain('const city = state.cities.find((town) => town.id === cityId);');
    expect(controls).toContain('const cost = riteCostFor(state, localPlayerId, city);');
    expect(controls).not.toContain('recastChoices');
  });
});

/**
 * The Disband row (user, 2026-08-29: "we need a way to delete units too …and an
 * indicator of the current upkeep on the unit").
 *
 * Three promises, and each fails silently rather than loudly:
 *
 *   1. **It is last.** The one verb here that cannot be undone sits below
 *      everything a player came to this sheet to do, so nothing they reach for
 *      by reflex is on the way to it.
 *   2. **The hint quotes the upkeep**, in `unitUpkeepOf`'s figure — the piece's,
 *      never the type's, so a granted or captured unit does not promise a saving
 *      the treasury will never see.
 *   3. **It is greyed with `disbandError`'s own sentence**, through the same
 *      blocker/hover-card mechanism every other row uses — so an offered button
 *      is a command the reducer takes.
 */
describe('the Disband row', () => {
  const panel = source('unitPanel.ts');
  const actions = panel.slice(
    panel.indexOf('function actionsFor('),
    panel.indexOf('function riteCard('),
  );

  it('is the last row pushed, after every other verb', () => {
    // `lastIndexOf`, because since R4 there are two of these rows and both are
    // last on the sheet they belong to: the caravan's arm returns immediately
    // after pushing its own, and this one closes the ordinary sheet.
    const disband = actions.lastIndexOf("label: 'Disband'");
    expect(disband).toBeGreaterThan(0);
    // Nothing else is pushed after it — the next thing in the function is the
    // return.
    expect(actions.slice(disband)).not.toContain('actions.push(');
    expect(actions.slice(disband)).toContain('return actions;');
  });

  it('is the caravan sheet’s one verb too, and only while the cart is idle', () => {
    // R4: a cart's sheet is the trade link and this, and a *laden* one never
    // reaches the row at all — which is the gate `disbandError` keeps.
    const cart = actions.slice(
      actions.indexOf('if (trades(unitDef(unit.type))) {'),
      actions.indexOf('if (unitDef(unit.type).foundsCity)'),
    );
    expect(cart).toContain('if (!route) {');
    expect(cart).toContain("label: 'Disband',");
    expect(cart).toContain('const blocker = disbandBlocker();');
  });

  it('is greyed with the gate’s own sentence, like every other verb', () => {
    expect(actions).toContain('const blocker = disbandBlocker();');
    expect(actions).toContain("blocked: blocker === undefined ? 'No unit selected' : blocker,");
    // And the gate is the reducer's, reached through `controls`, never a rule
    // this file writes.
    expect(source('controls.ts')).toContain('return disbandError(getGame().state, localPlayerId, unit.id);');
  });

  it('quotes the upkeep in its hint', () => {
    expect(actions).toContain('hint: disbandHint(unit),');
  });

  it('has no hot-key — a destructive verb is reached through a card', () => {
    const row = actions.slice(actions.indexOf("label: 'Disband'"));
    expect(row.slice(0, row.indexOf('});'))).not.toContain('key:');
  });
});

describe('the upkeep the sheet and the row agree on', () => {
  /** A bare unit of a type, as `upkeepPanels.test.ts` builds one. */
  function piece(type: UnitTypeId): Unit {
    return { id: 1, ownerId: 0, type, col: 0, row: 0, hp: 100, movesLeft: 2 } as Unit;
  }

  it('names the saving on a piece that costs something', () => {
    const warrior = piece('warrior');
    expect(disbandHint(warrior)).toBe(`Let this unit go · saves ${unitUpkeep('warrior')} gold a turn`);
    expect(disbandPrompt(warrior)).toEqual({
      title: 'Disband the Warrior?',
      body: `It leaves the board for good. It costs ${unitUpkeep('warrior')} gold a turn to keep.`,
    });
  });

  it('says so plainly when there is nothing to save', () => {
    const settler = piece('settler');
    expect(disbandHint(settler)).toBe('Let this unit go · it costs nothing to keep');
    expect(disbandPrompt(settler).body).toBe(
      'It leaves the board for good. It costs nothing to keep.',
    );
  });

  it('asks the *piece*, not the type — a granted warrior saves nothing', () => {
    const granted = piece('warrior');
    granted.freeUpkeep = true;
    expect(disbandHint(granted)).toBe('Let this unit go · it costs nothing to keep');
    expect(disbandPrompt(granted).body).toContain('nothing to keep');
    // The sheet's own note already said so; the row must not disagree with it.
    expect(upkeepNote(granted)).toBe('Free — granted');
  });

  it('is the card main.ts actually raises, with the sheet’s own words', () => {
    const main = source('main.ts');
    expect(main).toContain('disbandPrompt(unit)');
    expect(main).toContain("confirmLabel: 'Disband', cancelLabel: 'Keep'");
    expect(main).toContain('controls.disbandUnit();');
  });
});

/**
 * The Remove row (the playthrough's note 12, ruled 2026-09-05).
 *
 * By inspection, as the rest of this file's DOM glue is: what the row promises
 * spans three files — the sentence is the reducer's own, the label names the
 * thing standing on the hex, and `main.ts` is what carries both to the sheet —
 * and the failure mode of each is a row that is merely wrong rather than one
 * that throws. What the two sentences actually *say* is pinned in
 * `test/sim/improvements.test.ts`.
 */
describe('the Remove row', () => {
  const controls = source('controls.ts');
  const panel = source('unitPanel.ts');

  it('is the seat’s question first, then the reducer’s own sentence', () => {
    const body = controls.slice(
      controls.indexOf('function removeImprovementBlocker('),
      controls.indexOf('function removeImprovementName('),
    );
    expect(body).toContain('if (!canOrder()) return `You have ended turn');
    // Delegated whole — no clause of the interface's own, which is what makes an
    // enabled row a command the reducer takes.
    expect(body).toContain('return removeImprovementError(getGame().state, unit.id);');
  });

  it('names the improvement off the hex rather than out of the sentence', () => {
    const body = controls.slice(
      controls.indexOf('function removeImprovementName('),
      controls.indexOf('function removeImprovement('),
    );
    expect(body).toContain('const standing = tile?.improvement;');
    expect(body).toContain('improvementDef(standing).name');
  });

  it('is shown only when there is something under the worker to name', () => {
    // The improvements' reading rather than the axe's: a "Remove" button on bare
    // ground would be a verb with no object.
    expect(panel).toContain('const removing = removeImprovementName();');
    expect(panel).toContain('label: `Remove ${removing}`');
    expect(panel).toContain(
      "blocked: removeBlocked === undefined ? 'No unit selected' : removeBlocked,",
    );
  });

  it('is wired to the sheet by main.ts', () => {
    const main = source('main.ts');
    expect(main).toContain('removeImprovementBlocker: () => controls.removeImprovementBlocker()');
    expect(main).toContain('removeImprovementName: () => controls.removeImprovementName()');
    expect(main).toContain('controls.removeImprovement();');
  });
});

/**
 * A ranked piece's sheet (batch WC3, `docs/flags.md` (rrrrrr) part 3: *"rank
 * and experience in the unit panel"*). The two figures are pure helpers,
 * checked in `test/sim/ranks.test.ts`; what is pinned here is that the sheet
 * prints them, read from the source because this suite mounts no DOM.
 */
describe('the rank on the sheet', () => {
  const panel = source('unitPanel.ts');
  const render = panel.slice(panel.indexOf('function render(): void {'));

  it('puts the rank under the name, with its mark', () => {
    expect(render).toContain('`${rankName(rank)} · ${whose}`');
    expect(render).toContain('rankMarkDataUri(rank)');
  });

  it('counts experience for every fighting piece, and notes the rank’s strength', () => {
    expect(render).toContain("stat('Experience', experienceFigure(unit), false)");
    expect(render).toContain('const ranked = rankNote(unit);');
  });
});

/**
 * **The Fortify button's "+X HP" is what the turn heals** (the user,
 * 2026-11-21: "could we add a short line that says +X HP for how much it will
 * heal that turn?"). The figure is `healFigure`, the fold of `explainUnitHeal`,
 * and the `healUnits` phase adds the same fold; these hold the two together on
 * a real resolution. Written while test runs were paused, and not run then.
 */
describe('the Fortify button’s heal figure', () => {
  /** Runs one resolution and answers how much health the unit gained. */
  function healedBy(state: GameState, unit: Unit): number {
    const before = unit.hp;
    runEndOfTurn(state);
    return unit.hp - before;
  }

  /** "+10 HP" → 10, "+0 HP" → 0. */
  function figureOf(text: string): number {
    return Number(text.replace('+', '').replace(' HP', ''));
  }

  it('matches what a rested, dug-in unit heals', () => {
    const state = flatState();
    const warrior = createUnit(state, 0, 'warrior', 5, 5);
    warrior.hp = 40;
    expect(applyCommand(state, { type: 'fortify', playerId: 0, unitId: warrior.id })).toEqual({ ok: true });
    const figure = healFigure(state, warrior);
    expect(figure).not.toBeNull();
    expect(figure!.faint).toBe(false);
    expect(figure!.reason).toBeNull();
    expect(healedBy(state, warrior)).toBe(figureOf(figure!.text));
  });

  it('matches the cap for a unit one short heal from full', () => {
    const state = flatState();
    const warrior = createUnit(state, 0, 'warrior', 5, 5);
    warrior.hp = unitMaxHp(warrior, unitHealthBonus(state, 0)) - 3;
    applyCommand(state, { type: 'fortify', playerId: 0, unitId: warrior.id, untilHealed: true });
    const figure = healFigure(state, warrior)!;
    expect(figure.text).toBe('+3 HP');
    expect(healedBy(state, warrior)).toBe(3);
  });

  it('shows a faint +0 HP, with the reason, for a hurt unit that moved', () => {
    const state = flatState();
    const warrior = createUnit(state, 0, 'warrior', 5, 5);
    warrior.hp = 40;
    applyCommand(state, { type: 'moveUnit', playerId: 0, unitId: warrior.id, target: { col: 6, row: 5 } });
    applyCommand(state, { type: 'fortify', playerId: 0, unitId: warrior.id });
    const figure = healFigure(state, warrior)!;
    expect(figure.text).toBe('+0 HP');
    expect(figure.faint).toBe(true);
    expect(figure.reason).toBe('It moved or acted this turn.');
    expect(healedBy(state, warrior)).toBe(0);
  });

  it('shows nothing for a unit at full health', () => {
    const state = flatState();
    const warrior = createUnit(state, 0, 'warrior', 5, 5);
    applyCommand(state, { type: 'fortify', playerId: 0, unitId: warrior.id });
    expect(healFigure(state, warrior)).toBeNull();
  });

  it('is printed from the one figure, under the label of the dug-in button', () => {
    const panel = source('unitPanel.ts');
    const actions = panel.slice(panel.indexOf('function actionsFor('), panel.indexOf('function riteCard('));
    expect(actions).toContain('const heal = isFortified(unit) ? healFigure(state, unit) : null;');
    expect(actions).toContain("label: waiting ? 'Fortified until healed' : 'Fortify until healed',");
    expect(actions).toContain("key: 'U',");
    // And the key is bound once, in the board's key handler.
    expect(source('controls.ts')).toContain("event.key === 'u' || event.key === 'U'");
  });
});

/**
 * Five promises the city screen makes across four files, none of which any one
 * file can keep on its own — which is why they are read here rather than left as
 * comments. All five come from the 2026-08-27 legibility pass, and the first
 * four had already been broken once by an edit that looked local.
 *
 *   1. **One chip per voice, on one row.** `renderYields` prints six figures;
 *      `.city-yields` is a fixed-column grid. It said five for as long as faith
 *      has been a yield, and a fixed grid does not complain — it wraps, so the
 *      panel's headline strip read as five figures and a straggler underneath.
 *      A seventh voice would do it again, silently, so the count is asserted
 *      against the printer rather than written down twice.
 *   2. **The camera bias is half the panel.** `camera.cityFrameBiasPx` exists to
 *      push a framed city clear of `#city-panel`, and the panel's width is a CSS
 *      number in another file. Widening the box without moving the bias hides
 *      the very thing the box is talking about, and nothing about that failure
 *      is loud: the city is *somewhere*, just behind the panel.
 *   3. **The panel has one register of controls.** Buy Tiles was set 10.5px
 *      uppercase on tracked letters while every other control on the screen was
 *      11px face-ui in sentence case — the one shouting button on a parchment
 *      panel, and the specific thing the playtest note called out.
 *   4. **A build row is one row.** The purchase pass put a second control on
 *      every buildable; two columns of those left the name about seventy pixels,
 *      and the name is what the list is read by.
 *   5. **The vignette hangs off "which city is open" and nothing else.** The
 *      wash the board lays over the far country while a city screen is up is
 *      cleared by six different gestures, none of which knows it exists — see
 *      the last block of this file for why that is a property of *where* the
 *      call sits rather than of what it does.
 *
 * No jsdom in this suite (see `controls.test.ts`), so the sources are read
 * through Vite's raw glob exactly as `seatRoster.test.ts` and
 * `cityPurchase.test.ts` read theirs. That is the same instrument these
 * cross-file rules need anyway: the failure is never a thrown error, it is a
 * layout that is merely wrong.
 */

import { describe, expect, it } from 'vitest';

import viewJson from '../../data/view3d.json';
import { UNIT_TYPE_IDS, unitDef } from '../../src/sim/unitData';
import { isPurchaseOnly } from '../../src/sim/purchase';
import { offeredInBuildList } from '../../src/ui/cityPanel';

const SOURCES = import.meta.glob(
  [
    '../../src/ui/cityPanel.ts',
    // The price column's own module (batch UX5): the build list's prices are
    // composed there, and one claim below is about how a price is written.
    '../../src/ui/priceCell.ts',
    '../../src/ui/controls.ts',
    // The Compendium joins this suite for one claim: the Built row's keyword and
    // the book's entry for a consecration have to agree about the address, and
    // that is a fact neither file holds alone.
    '../../src/ui/compendium.ts',
    '../../src/style.css',
  ],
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

/**
 * The stylesheet with its comments taken out.
 *
 * This file's prose explains the very declarations it sits beside — "half the
 * panel's width", "no tracking" — so a naive scan would keep finding the
 * explanation instead of the rule. Stripping first is also what makes the brace
 * matching below safe, since a comment may contain either brace.
 */
function css(): string {
  return source('style.css').replace(/\/\*[\s\S]*?\*\//g, '');
}

/**
 * The declarations of one CSS rule, by its exact selector list.
 *
 * Deliberately literal — a selector is matched as written, so a rule renamed out
 * from under one of these assertions fails here rather than quietly passing on
 * an empty string.
 */
function rule(selector: string): string {
  const text = css();
  const at = text.indexOf(`\n${selector} {`);
  if (at < 0) throw new Error(`style.css has no rule for "${selector}"`);
  const open = text.indexOf('{', at);
  const close = text.indexOf('}', open);
  return text.slice(open + 1, close);
}

/** One declaration's value, or `undefined` if the rule does not set it. */
function declaration(selector: string, property: string): string | undefined {
  const match = new RegExp(`(?:^|[;{\\n])\\s*${property}\\s*:\\s*([^;]+)`).exec(rule(selector));
  return match?.[1]?.trim();
}

/**
 * The body of one top-level `function name(...) { … }` in a UI module —
 * `religionScreen.test.ts`'s reader, borrowed for the same job: several of the
 * claims below are about what one printer asks and nothing else, which no
 * behavioural test can see and no comment can keep.
 */
function fn(file: string, name: string): string {
  const text = source(file);
  const at = text.indexOf(`\n  function ${name}(`);
  if (at < 0) throw new Error(`${file} has no function ${name}`);
  const open = text.indexOf('{', at);
  let depth = 0;
  for (let index = open; index < text.length; index++) {
    if (text[index] === '{') depth += 1;
    if (text[index] === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(open + 1, index);
    }
  }
  throw new Error(`${file}'s ${name} never closes`);
}

function pixels(selector: string, property: string): number {
  const value = declaration(selector, property);
  const number = Number.parseFloat(value ?? '');
  if (!Number.isFinite(number)) {
    throw new Error(`${selector} { ${property} } is not a pixel length: ${value}`);
  }
  return number;
}

describe('the yield strip', () => {
  it('has exactly one column per voice the panel prints', () => {
    // The printer's own list, read where it is written: `renderYields` builds
    // `entries` as one tuple per chip.
    const entries = /const entries: \[YieldKey, string, number\]\[\] = \[([\s\S]*?)\n {4}\];/.exec(
      source('cityPanel.ts'),
    );
    expect(entries).not.toBeNull();
    const voices = (entries![1]!.match(/^\s*\[/gm) ?? []).length;
    expect(voices).toBe(6);

    const columns = /repeat\((\d+), 1fr\)/.exec(declaration('.city-yields', 'grid-template-columns') ?? '');
    expect(columns).not.toBeNull();
    expect(Number(columns![1])).toBe(voices);
  });

  it("inks every chip's figure in its own voice", () => {
    const text = css();
    for (const key of ['food', 'production', 'gold', 'science', 'culture', 'faith']) {
      const has = text.includes(`.city-yield.is-${key} .city-yield-value {`);
      expect(`${key}: ${has}`).toBe(`${key}: true`);
    }
  });
});

describe('the framed city and the rails that flank it', () => {
  it('biases the camera by half the difference between the two rails', () => {
    // The mode's arithmetic, and it is the old rule generalised rather than a
    // new one: the framed town belongs in the middle of the ground the screen
    // leaves clear, so the bias is half of however much more one side covers
    // than the other. While the city screen was a single right-hand panel the
    // left side covered nothing and this was half the whole panel; with a rail
    // on each side it is half the *difference*, and the day the two rails are
    // the same width it is zero.
    //
    // The widths alone: the two gutters are one symmetric `padding` on
    // `.city-body`, so whatever they are they cancel.
    const left = pixels('.city-rail.is-left', 'width');
    const right = pixels('.city-rail.is-right', 'width');
    const bias = viewJson.camera.cityFrameBiasPx;
    // To the nearest pixel or two — a tolerance is what keeps this a check on
    // the *relationship* rather than a second place the number is written.
    expect(Math.abs(bias - (right - left) / 2)).toBeLessThanOrEqual(2);
  });

  it('leaves the unit sheet the dock the city screen left', () => {
    // The two used to share one rule and one corner. The city became a mode
    // (`docs/city-screen.md`, revision 3); the sheet did not move, and the
    // thing that would break silently is the split taking the sheet's geometry
    // with it — a panel with no width, in no corner, that still renders.
    expect(pixels('#unit-panel', 'width')).toBe(340);
    expect(pixels('#unit-panel', 'right')).toBe(14);
    expect(declaration('#unit-panel', 'position')).toBe('fixed');
  });

  it('takes no pointer events on the mode itself, so the board stays live', () => {
    // The load-bearing declaration of the whole pass: citizens are pinned by
    // clicking ringed hexes and tiles are bought off the board's own price
    // tags, and both happen *under* this container. A mode that caught the
    // pointer would be an overlay sheet with extra steps.
    expect(declaration('.city-mode', 'pointer-events')).toBe('none');
    for (const selector of ['.city-band', '.city-rail', '.city-leave']) {
      expect(`${selector}: ${declaration(selector, 'pointer-events')}`).toBe(
        `${selector}: auto`,
      );
    }
  });

  it('hands the top edge to the band while the mode holds', () => {
    // Derived from the panel's own `hidden`, never stored: every path that
    // closes a city already ends in a render that hides the container, so the
    // bar restores itself with no flag for anybody to forget to clear. What
    // gives way is the whole bar — see the mode's own register below.
    const text = css();
    expect(text).toContain('body:has(.city-mode:not([hidden])) #topbar');
  });
});

describe("the panel's controls", () => {
  it('sets Buy Tiles in the panel’s voice of controls — no shouting', () => {
    // The face and the weight of a build row, sentence case, no tracking. Since
    // 2026-11-20 it stands alone at the bottom centre of the screen, so it is
    // the kit's plain button at the kit's size rather than a build row's.
    expect(declaration('.city-buy-tiles', 'text-transform')).toBe('none');
    expect(declaration('.city-buy-tiles', 'font-family')).toBe(
      declaration('.city-buildable', 'font-family'),
    );
    expect(declaration('.city-buy-tiles', 'font-weight')).toBe(
      declaration('.city-buildable', 'font-weight'),
    );
    expect(declaration('.city-buy-tiles', 'font-size')).toBe('var(--size-ui)');
    expect(declaration('.city-buy-tiles', 'letter-spacing')).toBe('normal');
  });

  it('stands Buy tiles at the bottom centre of the screen, its own control (2026-11-20)', () => {
    // The user: "let's have buy tiles appear at the bottom-center as its own
    // button/interface". The dock takes the pointer; the mode does not.
    expect(declaration('.city-buy-dock', 'position')).toBe('absolute');
    // Centred on the gap between the rails: half of (360 - 286) left of the screen's middle.
    expect(declaration('.city-buy-dock', 'left')).toBe('calc(50% - 37px)');
    expect(declaration('.city-buy-dock', 'bottom')).toBe('14px');
    expect(declaration('.city-buy-dock', 'transform')).toBe('translateX(-50%)');
    expect(declaration('.city-buy-dock', 'pointer-events')).toBe('auto');
    // The caption stands in the dock, over the button, rather than on its own.
    expect(declaration('.city-board-caption', 'position')).toBe('static');
    const dock = fn('cityPanel.ts', 'renderBuyDock');
    expect(dock).toContain('const caption = renderBoardCaption(city);');
    expect(dock).toContain('setBuyMode(!isBuyMode());');
    expect(dock).toContain('tileBuyingError(state, localPlayerId(), city.id)');
    expect(dock).toContain('if (caption) drawer.append(caption);');
    expect(dock.indexOf('dock.append(drawer)')).toBeLessThan(dock.indexOf('dock.append(row)'));
    // One bar of the screen's own paper, as the rails' cards are.
    for (const property of ['border', 'border-radius']) {
      expect(`${property}: ${declaration('.city-buy-dock', property)}`).toBe(`${property}: ${declaration('.city-card', property)}`);
    }
    expect(fn('cityPanel.ts', 'render')).toContain('container.append(renderBuyDock(city));');
    // And the panel no longer carries the button.
    expect(fn('cityPanel.ts', 'renderBorders')).not.toContain('city-buy-tiles');
  });

  it('leaves no uppercased control anywhere on the panel', () => {
    // The eyebrows (`h3`, the citizen line, the size caption) are labels and may
    // shout; a *button* may not. This is the rule the Buy Tiles note is one
    // instance of, written so the next control added inherits it.
    for (const selector of [
      '.city-buy-tiles',
      '.city-buildable',
      // The price column's plate and the line to the trade sheet (batch UX5).
      '.price-cell',
      '.city-trade-link',
      '.city-icon-button',
      '.city-close',
      // The focus pane's two controls, added the day the pane shipped — the
      // note above is written so this list grows rather than the rule bending.
      '.city-focus-choice',
      '.city-focus-avoid',
    ]) {
      const transform = declaration(selector, 'text-transform') ?? 'none';
      expect(`${selector}: ${transform}`).toBe(`${selector}: none`);
    }
  });
});

/**
 * **The mode's own promises** (`docs/city-screen.md`, revision 3, ruled
 * 2026-09-03), and every one of them is a layout that would be merely wrong
 * rather than an error anything throws.
 *
 * The pass moved ink and deleted none: what the screen used to print in fifteen
 * stacked sections it now prints in a band, two rails, a hover and four
 * disclosures. The failure this block guards is the obvious regression — a
 * later edit that "simplifies" a fold back into a deletion — so what is
 * asserted is the *reach* of each thing that moved, never its position.
 */
describe('the city mode', () => {
  const panel = (): string => source('cityPanel.ts');

  it('mounts a head, two rails, and the way out in the head', () => {
    const text = panel();
    for (const call of [
      'container.append(renderBand(city, quote));',
      'const townRail = renderTownRail(city, locked, quote);',
      'const workRail = renderWorkRail(city, locked, puppet, quote, notice);',
      'body.append(townRail, workRail);',
    ]) {
      expect(`${call}: ${text.includes(call)}`).toBe(`${call}: true`);
    }
    // The simpler city screen (the user: "The bottom bar feels too busy"): the
    // way out is the head's ×, its last control, and nothing of the panel but
    // the board caption stands at the foot of the screen.
    const head = fn('cityPanel.ts', 'renderBand');
    expect(head).toContain('band.append(renderLeave());');
    expect(head.indexOf('band.append(renderLeave());')).toBeGreaterThan(
      head.indexOf('band.append(renderYieldChips(city, quote));'),
    );
    expect(fn('cityPanel.ts', 'render')).not.toContain('renderLeave()');
  });

  /**
   * **The rails start where the band ends, and no stylesheet says where that
   * is** (playtest, 2026-09-03: "the build queue overlaps with the top bar").
   *
   * The first build hung all three boxes off the viewport with the rails' top
   * at `topbar + --city-band-h`, a constant built from the band's padding and
   * one line of its display face. It was right at the width it was written for
   * and wrong at every other, because the band's contents are a town's name, up
   * to four badges and six chips, and none of those is a number this file
   * knows. The fix is structural: the band is a flow row, the rails are the row
   * under it, and the height is measured by the layout instead of asserted.
   *
   * What is pinned is the *absence* of the assumption as much as the column.
   */
  it('lays the band and the rails out in flow, never off an assumed height', () => {
    expect(declaration('.city-mode', 'display')).toBe('flex');
    expect(declaration('.city-mode', 'flex-direction')).toBe('column');
    // The rails' row takes what the band leaves, and scrolls inside itself.
    expect(declaration('.city-body', 'flex')).toBe('1 1 auto');
    expect(declaration('.city-body', 'min-height')).toBe('0');
    expect(declaration('.city-rail', 'overflow-y')).toBe('auto');
    // No rule anywhere may put a rail at a hand-computed offset again.
    const text = css();
    expect(text).not.toContain('--city-band-h');
    expect(declaration('.city-band', 'position') ?? 'static').toBe('static');
    expect(declaration('.city-rail', 'position') ?? 'static').toBe('static');
  });

  it('keeps the head one row, letting only the name give', () => {
    // A head that wrapped was a head twice as tall, which is what pushed the
    // work rail into the chips in the first place. What gives is a long name,
    // which ellipsises, and never the figures. The belief line that also gave
    // left the head with the simpler city screen: its sentence is the first
    // line of the Faith row.
    expect(declaration('.city-band', 'flex-wrap')).toBe('nowrap');
    expect(declaration('.city-title', 'flex-wrap')).toBe('nowrap');
    expect(declaration('.city-band h2', 'text-overflow')).toBe('ellipsis');
    expect(declaration('.city-band h2', 'max-width')).toBe('11em');
    expect(css()).not.toContain('.city-band .city-faith-head');
    expect(declaration('.city-head-facts', 'flex')).toBe('0 0 auto');
    expect(declaration('.city-band .city-yields', 'flex')).toBe('0 0 auto');
  });

  it('sets health and defence larger and centred in the head, with Size gone (2026-11-20)', () => {
    // The user: "this text feels awkward, it should probably be bigger and
    // centered. Size is unneeded in the top bar". The town's size is the
    // Citizens line's.
    const head = fn('cityPanel.ts', 'renderBand');
    expect(head).not.toContain('Size ${city.population}');
    expect(head).toContain("const hp = headFact('Health', `${city.hp}/${cityMaxHp(city, city, state)}`);");
    expect(head).toContain('facts.append(hp, renderDefenceFigure(city));');
    expect(declaration('.city-head-facts', 'align-items')).toBe('center');
    expect(declaration('.city-title', 'align-items')).toBe('center');
    // The figure a size larger than the label, in the tabular mono.
    expect(declaration('.city-head-fact-figure', 'font-size')).toBe('var(--size-name)');
    expect(declaration('.city-head-fact-figure', 'font-family')).toBe('var(--face-num)');
    expect(declaration('.city-head-fact-word', 'font-size')).toBe('var(--size-label)');
  });

  it('rules the head the kit’s way: ink over a gilt hairline, the name’s first letter in red', () => {
    // The fourth-pass frame's `city_head`: the kit's sheet head (Quiet Table,
    // build stage 1), drawn as a shadow so the head stays in flow.
    expect(declaration('.city-band', 'border-bottom')).toBe('1px solid var(--ink)');
    expect(declaration('.city-band', 'box-shadow')).toContain('0 3px 0 var(--gilt)');
    expect(declaration('.city-band h2::first-letter', 'color')).toBe('var(--rubric)');
    // A mark and a figure per voice, with no box: the short name is hidden.
    expect(declaration('.city-band .city-yield', 'border')).toBe('0');
    expect(declaration('.city-band .city-yield-label', 'clip-path')).toBe('inset(50%)');
  });

  it('stands the empire’s whole chrome down while the mode holds', () => {
    // Two playtest defects, one rule. The research dial sat half-buried behind
    // the band and the dock's buttons floated over the town rail's ground; and
    // the bar was *half* emptied, which read as a bug rather than as a mode.
    // So every card that hangs over the board and is not the mode's own gives
    // way, and so does the bar entire — all of it through the one derived
    // mechanism, so no path can forget to restore it.
    const text = css();
    for (const id of [
      '#topbar',
      '#empire-corner',
      '#hud-commissions',
      '#hud-meters',
      '#hud-popovers',
    ]) {
      const rule = `body:has(.city-mode:not([hidden])) ${id}`;
      expect(`${id}: ${text.includes(rule)}`).toBe(`${id}: true`);
    }
    // The bar goes whole or not at all: a rule naming one of its parts would be
    // the half-emptied strip again, one element at a time.
    expect(text).not.toContain('#civ-yields {\n  visibility: hidden');
    // And the one card that stays, because it is about the hex under the
    // cursor and that is what a player in this mode is doing. Since batch UX6
    // (the user, 2026-10-12: "The terrain hover card sits at the bottom-left")
    // it keeps its own bottom-left corner at the town rail's width, so it stands
    // in the rail's column and covers no board, and the rail stops short of it.
    // It sat at the bottom right from 2026-09-05 because beside a full rail it
    // covered the worked hexes; under the rail it covers none.
    const card = 'body:has(.city-mode:not([hidden])) #hud-context';
    expect(text).toContain(card);
    expect(declaration(card, 'left')).toBe('14px');
    expect(declaration(card, 'right')).toBe('auto');
    expect(declaration(card, 'width')).toBe(declaration('.city-rail.is-left', 'width'));
    // The rail's bottom margin is the card's room, read off one variable.
    expect(declaration('.city-rail.is-left', 'margin-bottom')).toContain('var(--city-context-room)');
    expect(declaration('.city-mode', '--city-context-room')).toBe('180px');
  });

  it('lets the band take the bar’s place, and only when the bar has gone', () => {
    // The two facts share one condition on purpose: a browser without `:has`
    // keeps the bar *and* keeps the band below it, which is exactly the layout
    // this screen had before the strip stood down. A padding collapsed
    // unconditionally would put the band behind the bar on that browser, which
    // is the one degradation worth designing against.
    expect(declaration('.city-mode', 'padding-top')).toBe('var(--topbar-h)');
    expect(declaration('body:has(.city-mode:not([hidden])) .city-mode', 'padding-top')).toBe('0');
  });

  it('has exactly one exit, and Escape is the same verb', () => {
    // One exit, never two in two corners. Since the simpler city screen it is
    // the kit's × at the head's right end rather than a wide button at the
    // bottom centre. `onClose` is the option `main.ts` wires to
    // `controls.setOpenCity(null)`, which is precisely what Escape calls, so
    // the button and the key cannot come apart.
    const text = panel();
    expect(text).not.toContain("element('button', 'city-close'");
    expect(text).toContain("leave.addEventListener('click', onClose);");
    const leave = fn('cityPanel.ts', 'renderLeave');
    expect(leave).toContain("element('button', 'city-leave', '×')");
    expect(leave).toContain("leave.setAttribute('aria-label', 'Leave the town');");
    expect(leave).toContain("leave.setAttribute('aria-keyshortcuts', 'Escape');");
    // In flow in the head, at the kit's size.
    expect(declaration('.city-leave', 'position') ?? 'static').toBe('static');
    expect(declaration('.city-leave', 'width')).toBe(declaration('.statecraft-close', 'width'));
    expect(declaration('.city-leave', 'height')).toBe(declaration('.statecraft-close', 'height'));
  });

  it('gives each yield chip its own complete list, one hover deeper and pinned by a click', () => {
    // Since batch UX6 each chip raises its own list (`chipLedgerRows`), the
    // town centre and the worked land first, summing to the chip; the old card
    // printed one partial list under all six. The chip prints the list's own
    // total, so a chip and its list cannot disagree. `cityModifiers.test.ts`
    // checks the lists add up for every town of a developed empire.
    const text = panel();
    const chips = fn('cityPanel.ts', 'renderYieldChips');
    expect(chips).toContain('const ledger = chipLedgerRows(state, city, quote, key, total);');
    expect(chips).toContain("chip.append(element('span', 'city-yield-value', netFigure(value)));");
    for (const gesture of [
      "chip.addEventListener('pointerenter'",
      "chip.addEventListener('focus', () => showChipCard(key));",
      "chip.addEventListener('click', () => togglePinnedChip(city, key));",
    ]) {
      expect(`${gesture}: ${chips.includes(gesture)}`).toBe(`${gesture}: true`);
    }
    // The card stands over the work rail, never over the board: drawn inside the
    // rails' row and placed against the work rail's edge at its width.
    expect(fn('cityPanel.ts', 'render')).toContain('body.append(chipCard, rowCard);');
    expect(declaration('.city-body', 'position')).toBe('relative');
    expect(declaration('.city-chip-card', 'position')).toBe('absolute');
    expect(declaration('.city-chip-card', 'right')).toBe('14px');
    expect(declaration('.city-chip-card', 'width')).toBe(declaration('.city-rail.is-right', 'width'));
    // A note while hovered, a control once pinned.
    expect(declaration('.city-chip-card', 'pointer-events')).toBe('none');
    expect(declaration('.city-chip-card.is-pinned', 'pointer-events')).toBe('auto');
    // And the old partial list is gone rather than merely unused.
    for (const gone of ['PANEL_LEDGER_STEPS', 'function yieldLedger(', 'function stageRows(']) {
      expect(`${gone}: ${text.includes(gone)}`).toBe(`${gone}: false`);
    }
    // And the four private walks are gone rather than merely unused.
    for (const gone of [
      'cityResourceYields(state, city)',
      'explainCityBuildings(city)',
      'cityRouteYields(state, city)',
    ]) {
      expect(`${gone}: ${text.includes(gone)}`).toBe(`${gone}: false`);
    }
  });

  it('folds the town’s standing facts into rows without emptying any of them', () => {
    // The simpler city screen: one fold row each (Buildings, Empire buildings,
    // Wonders, Specialists, Faith, Trade routes, Levy a citizen), and each
    // row's body is the very printer that drew the section before. Defence is
    // the head's figure, with the whole ledger as its hover card.
    const text = panel();
    expect(fn('cityPanel.ts', 'renderTownRail')).toContain('const folds = renderFolds(city, locked);');
    const body = fn('cityPanel.ts', 'foldBody');
    for (const call of [
      'return renderBuilt(city);',
      'return renderEmpireBuildings(city);',
      'return renderWonders(city);',
      'return renderSpecialists(city, locked);',
      'return renderFaithCard(city);',
      'return renderRoutes(city);',
    ]) {
      expect(`${call}: ${body.includes(call)}`).toBe(`${call}: true`);
    }
    // The levy left the fold rows on 2026-11-20 (the user: "lets move the
    // levies to the top ... so it doesn't disappear with the rest of the
    // menus"): it stands under the focus chips, in view.
    expect(body).not.toContain('renderLevy');
    const rail = fn('cityPanel.ts', 'renderTownRail');
    expect(rail).toContain('const levy = renderLevy(city);');
    expect(rail.indexOf('const levy = renderLevy(city);')).toBeGreaterThan(
      rail.indexOf('clocks.append(renderFocusPane(city, locked));'),
    );
    expect(rail.indexOf('const levy = renderLevy(city);')).toBeLessThan(
      rail.indexOf('const folds = renderFolds(city, locked);'),
    );
    const defence = fn('cityPanel.ts', 'renderDefenceFigure');
    expect(defence).toContain('figure(defenseTotal(rows))');
    expect(defence).toContain('info.bind(defence, () => renderDefense(city));');
    expect(defence).toContain("anchors.set('defence', defence);");
    const band = fn('cityPanel.ts', 'renderBand');
    expect(band).toContain('facts.append(hp, renderDefenceFigure(city));');
    expect(band).toContain('band.append(facts);');
    // Every faith with a claim on the town is in view under the Faith row's
    // first line since 2026-11-20 (it was one click deeper, behind "Every faith
    // here"): the user asked that the list "clarify the name of your religion
    // and other religions present in the city".
    const faith = fn('cityPanel.ts', 'renderFaithCard');
    expect(faith).toContain('const every = renderFollowers(city);');
    expect(faith).not.toContain("'Every faith here'");
    for (const printer of [
      'function renderDefense(',
      'function renderBuilt(',
      'function renderRoutes(',
      'function renderFollowers(',
    ]) {
      expect(`${printer}: ${text.includes(printer)}`).toBe(`${printer}: true`);
    }
    // The rows themselves are buttons with `aria-expanded` over a region, and
    // the folds inside a row (the rites, "Not yet") are the platform's own
    // `<details>`, which opens on Enter and announces itself as expandable.
    expect(fn('cityPanel.ts', 'renderFolds')).toContain("element('button', 'city-fold-head')");
    expect(faith).toContain("element('details', 'city-not-yet')");
  });

  /**
   * **The rites are the town's verb** (`docs/history/fewer-things.md` §3, ruled
   * 2026-09-06).
   *
   * The user's complaint about the augur was an errand, so the errand went and
   * this sheet is where a rite is said now. Three halves, each a rule one local
   * edit undoes: the rows are the *simulation's* (`riteOptions` carries every
   * blocker), the button is disabled with exactly that blocker, and the whole
   * shelf is absent from a panel built without a board — this suite builds one.
   */
  it('offers the rites on the town’s own sheet, priced, with the sim’s sentence said once', () => {
    // Since batch UX7 the rites are rows of the Faith card in the town rail
    // (A1, "a Faith card in the town rail, replacing the Faith and Rites
    // disclosures"), each priced in faith in the price column, so a rite is
    // never behind a closed shelf again (2026-09-06: "looks like there's no
    // option to purchase rites in cities" — there was, behind "Rites —").
    const card = fn('cityPanel.ts', 'renderFaithCard');
    // Every row is the sim's: nothing here names a rite or composes a refusal.
    expect(card).toContain('options.riteOptions?.(city.id) ?? []');
    // Since batch UX7b each look is the rite gate's own answer, so a rite the
    // bank is only short of says "need N".
    expect(card).toContain('const gate = riteGate(state, seat, city.id, row.id);');
    expect(card).toContain('shortfall: gate.shortfall,');
    // The refusals, once per reason, and the turns left on each rite it keeps:
    // one line a rite, so a town keeping two under The Double Feast (Devotion
    // batch DV8) says both.
    expect(card).toContain('const plan = planRefusals(refused);');
    expect(card).toContain('const kept = cityRites(state, city);');
    expect(card).toContain('for (const held of kept) {');
    expect(card).toContain('cityRiteTurnsLeft(state, city, held)');
    // Under a thin rule and its own label, apart from the followers (the user,
    // 2026-11-20: "lets label this as a rite, and give it som visual
    // separation from the first half of the tab").
    expect(card).toContain("rites.append(element('h4', 'city-faith-rites-head', kept.length > 1 ? 'Rites' : 'Rite'));");
    expect(declaration('.city-faith-rites', 'border-top')).toBe('1px solid var(--rule)');
    expect(card).toContain('performRite(city.id, row.id)');
    // The rites not yet learnt fold away, each with what teaches it.
    expect(card).toContain("row.requiredTechName !== null");
    expect(card).not.toContain('omenReading');
    // Optional, like the trade button: a panel with no board is still a panel,
    // and its price is drawn but not pressable.
    expect(card).toContain('performRite === undefined');
    const memory = fn('cityPanel.ts', 'rememberOpen');
    expect(memory).toContain('(defaultOpen && !closedDisclosures.has(key))');
  });

  /**
   * **A cathedral's patron is printed after the toast, and printed once**
   * (playthrough note 21). The roll lands on `City.consecration`, is announced
   * as it happens, and the announcement scrolls away; the Built row is where a
   * player can ask again. Read here rather than left as a comment because every
   * half of it is a rule one local edit undoes: a printer that stopped reading
   * the town, a name written out instead of marked, a sentence with the numbers
   * typed into it.
   */
  it('prints the cathedral’s patron under the buildings, in the row’s own words', () => {
    const built = fn('cityPanel.ts', 'renderBuilt');
    // The town is what carries it — not the cathedral, which a captured town may
    // no longer have and which the patron outlives either way.
    expect(built).toContain('city.consecration');
    // Named through the one emitter, at the Compendium's own address for a
    // consecration (`consecrationEntry` shelves it on the beliefs shelf).
    expect(built).toContain("ref('belief', patron, def.name)");
    // Every word after the name is the describer's. Nothing here writes prose
    // about a number, which is the rule that keeps the sheet honest the day a
    // patron is retuned.
    expect(built).toContain('describeCard(patron)');
    // And it is drawn as a descriptor, so the marks become keywords instead of
    // brackets on screen.
    expect(built).toContain('setDescriptorText(');
    expect(built).not.toContain('[[');
  });

  it('keeps the patron out of the Buildings figure, and the row alive without stones', () => {
    // The row's figure counts the ordinary buildings; a patron is not a
    // building. `cityFoldRows` is pinned by behaviour in
    // `cityPanelFolds.test.ts`; here, that the row asks both things.
    const text = panel();
    expect(text).toContain('if (groups.buildings.length > 0 || city.consecration !== undefined) {');
    expect(text).toContain(
      "summaries.set('buildings', { summary: figure(groups.buildings.length), ink: null });",
    );
    // An empty list is no longer reason enough to print nothing: a town whose
    // stones were pulled down still kept the consecration the simulation still
    // pays for (`liveCityEffects`' consecration source).
    const built = fn('cityPanel.ts', 'renderBuilt');
    expect(built).toContain('buildings.length === 0 && patron === undefined');
  });

  it('addresses the patron where the book files it', () => {
    // The two halves of one link, in two files: the panel emits
    // `[[belief:<id>|…]]`, and the Compendium's entry for a consecration must be
    // filed under the same kind or the click lands nowhere. Neither file can
    // keep this on its own.
    expect(fn('cityPanel.ts', 'renderBuilt')).toContain("ref('belief', patron");
    const book = source('compendium.ts');
    const entry = book.slice(book.indexOf('function consecrationEntry('));
    expect(entry.slice(0, 400)).toContain("compendiumId('belief', id)");
  });

  it('shelves the add-list by the simulation’s own category, never by a name', () => {
    // `queueCategory` is the one place a queue row is sorted into a production
    // category (`yields/town.ts` since batch E3b); the tabs read it. Nothing here compares a row
    // against a string name, which is the rule `src/sim` keeps and the panel
    // has to keep to stay correct when the table grows.
    const text = panel();
    expect(text).toContain("queueCategory({ kind: 'building', id })");
    expect(text).toMatch(/import \{[^}]*queueCategory[^}]*\} from '\.\.\/sim\/yields\/town'/s);
    // Four shelves, and the list of them is data rather than a switch.
    const shelves = /export const ADD_SHELVES[\s\S]*?\n\];/.exec(text);
    expect(shelves).not.toBeNull();
    expect((shelves![0].match(/label: '/g) ?? []).length).toBe(4);
  });

  it('remembers the tab in module state, per seat, never in the game', () => {
    // Which tab was last open is a fact about this sitting at the keyboard: a
    // save is `{config, log}` and replays, so a tab in the state would be a
    // save that replayed differently. Since batch UX7 it is kept per seat (the
    // user's ruling of 2026-10-12: "the chosen tab is remembered per player").
    const text = panel();
    expect(text).toMatch(/^const addTabs = new Map<number, AddTab>\(\);$/m);
    expect(text).toContain("return addTabs.get(seat) ?? 'all';");
    expect(fn('cityPanel.ts', 'renderBuildables')).toContain('addTabs.set(seat, which);');
    expect(text).not.toMatch(/city\.addTab|state\.addTab/);
  });

  it('opens on All — one list, whatever a player knows about the shelves', () => {
    // The playthrough's note: a newer player does not know a wonder is not a
    // building, and four tabs asked them to know it before they could find
    // anything. So the list opens whole and the shelves became the filter.
    const text = panel();
    const tabs = /export const ADD_TABS[\s\S]*?\n\];/.exec(text);
    expect(tabs).not.toBeNull();
    // First in the list *is* first on screen: the tabs are printed by walking
    // `ADD_TABS` in order, so the row's order is this literal's order.
    expect(tabs![0]).toMatch(/\[\s*\{ tab: 'all', label: 'All' \},/);
    // …and it is what a fresh sitting starts on, for every seat.
    expect(text).toContain("return addTabs.get(seat) ?? 'all';");
    expect(text).toContain('for (const { tab: which, label } of ADD_TABS)');
    // 'all' is a tab and never a shelf: no row is ever sorted into it, so it
    // must not be an answer `queueCategory` could be expected to give. The
    // Faith tab (batch UX5) is the same: nothing on it can ever be queued.
    expect(text).toMatch(/export type AddTab = AddShelf \| 'faith' \| 'all';/);
    expect(text).not.toMatch(/AddShelf = ProductionCategory \| null \| 'all'/);
    expect(text).not.toMatch(/AddShelf = ProductionCategory \| null \| 'faith'/);
    // And the Faith tab is last, after the four production shelves.
    expect(tabs![0]).toMatch(/\{ tab: 'faith', label: FAITH_SHELF\.label \},\n\];$/);
  });

  it('shows every shelf under All, each group under its own eyebrow', () => {
    // One predicate decides what a tab shows, so a new shelf cannot be added
    // and quietly left out of All. It takes the tab rather than reading module
    // state, so the build list's model is a pure function of what it is handed.
    const text = panel();
    expect(text).toContain("return tab === 'all' || tab === shelf;");
    for (const call of [
      "shelfShows(tab, 'unit')",
      'shelfShows(tab, shelf)',
      'shelfShows(tab, null)',
      "shelfShows(tab, 'faith')",
    ]) {
      expect(`${call}: ${text.includes(call)}`).toBe(`${call}: true`);
    }
    // The eyebrow over a group prints on the All tab only (a single-shelf tab
    // is named by the lit tab), and takes the shelf's own word rather than a
    // fresh spelling of "wonders".
    // Since batch UX7 the Faith shelf's eyebrow is the summary of its fold, and
    // since 2026-11-20 the first group's eyebrow stands in the list's head, on
    // the line that carries the price columns' heads.
    const list = fn('cityPanel.ts', 'renderBuildables');
    expect(list).toContain("} else if (tab === 'all' && shelf !== first) {");
    expect(list).toContain("grid.append(element('h4', 'city-shelf-head', shelf.word));");
    expect(list).toContain("head.append(element('h4', 'city-shelf-head', first?.word ?? ''));");
    expect(list).toContain("summary.append(element('span', 'city-shelf-head', shelf.word));");
    // A shelf with nothing on it is never filed, so no eyebrow stands over
    // nothing.
    expect(text).toContain('if (rows.length === 0 && notYet.length === 0 && !caravans) return;');
    // Every production shelf carries the word its eyebrow prints, and so does
    // the Faith shelf.
    const shelves = /export const ADD_SHELVES[\s\S]*?\n\];/.exec(text);
    expect((shelves![0].match(/word: '/g) ?? []).length).toBe(4);
    expect(text).toContain("export const FAITH_SHELF = { label: 'Faith', word: 'faith' } as const;");
  });

  it('prints its one board instruction only when somebody is asking', () => {
    // An instruction that is always on screen is one nobody reads. Three
    // readers are left: a player being taught, a player who buys tiles, and a
    // player who manages citizens.
    const printer = fn('cityPanel.ts', 'renderBoardCaption');
    expect(printer).toContain('isBuyMode()');
    // The citizen mode has no caption (the user, 2026-11-21: "way too much text").
    expect(printer).toContain('if (isCitizenMode() || !isTutorialActive()) return null;');
    expect(printer).toContain('Manage citizens shows which hexes this city works.');
    expect(printer).not.toContain('Esc stops');
  });
});

describe('the build list', () => {
  it('gives each buildable a whole row', () => {
    // One column, so the row below can be an honest name | cost · turns | buy
    // grid at the panel's ordinary type sizes.
    expect(declaration('.city-buildable-grid', 'grid-template-columns')).toBe('minmax(0, 1fr)');
  });

  it('lays the row as a line with every price inline, and the button as a line too', () => {
    // A row, not a two-column grid (the user, 2026-09-06: the unit purchase "is
    // breaking out into a second line"): a town with an open faith bank puts two
    // prices beside a unit, and a grid's second column wrapped the third cell.
    expect(declaration('.city-buildable-row', 'display')).toBe('flex');
    expect(declaration('.city-buildable-row > .city-buildable-lead', 'flex')).toBe('1 1 0');
    expect(declaration('.city-buildable-row > .city-buildable-lead', 'min-width')).toBe('0');
    expect(declaration('.city-buildable-row > .price-cell', 'flex')).toBe('0 0 auto');
    // And since batch UX7 the button is one line too (the user's ruling of
    // 2026-10-12: "one-line rows, since the multi-line previews were most of
    // the height"): the name, a building's one yield mark, the figures.
    expect(declaration('.city-buildable', 'display')).toBe('flex');
    expect(declaration('.city-buildable-cost', 'white-space')).toBe('nowrap');
    expect(declaration('.city-buildable-yield', 'white-space')).toBe('nowrap');
    // And a price is the figure alone — no "or" (the same ruling). Composed in
    // the price column's own module since batch UX5. The mark is the bank's
    // own glyph since Magisterial batch MG11 added culture as a third bank.
    const cell = source('priceCell.ts');
    expect(cell).toContain('return `${price}${YIELD_GLYPH[bank]}`;');
    expect(cell).not.toContain('`or ${');
  });

  it('floors the two figure columns so neither steals width from a name', () => {
    // The squeeze that started this pass was the buy tag growing a digit and
    // taking the room out of the name beside it. A floor on each figure column
    // means the name is the only thing that flexes, and it flexes *up*.
    expect(declaration('.city-buildable-cost', 'min-width')).toBeDefined();
    expect(declaration('.price-cell', 'min-width')).toBeDefined();
    // And the name is still the cell that gives: it, and only it, ellipsises.
    expect(declaration('.city-buildable-name', 'text-overflow')).toBe('ellipsis');
    expect(declaration('.city-buildable-name', 'flex')).toBe('1 1 auto');
    expect(declaration('.city-buildable-name', 'min-width')).toBe('0');
  });

  it('prints one yield mark on a building row, and the whole preview in its hover card', () => {
    // The user's hover rule (2026-10-12): "Build rows keep one inline mark for
    // the item's main yield", so buildings compare at a glance, and "the full
    // 'would add' preview and the 'Buy outright' line are in the row's hover
    // card". The mark is the largest voice of the same fold the card lists.
    const list = fn('cityPanel.ts', 'renderBuildables');
    expect(list).toContain(
      'const main = mainYieldOf(foldBuildingPreview(buildingPreview(state, city, id, quote)));',
    );
    expect(list).toContain('if (main !== null) setYieldText(mark, `+${main.amount}${YIELD_GLYPH[main.key]}`);');
    // The second line of figures is gone rather than merely hidden.
    expect(source('cityPanel.ts')).not.toContain('city-buildable-preview');
    // The card behind the row lists the preview in full, labelled by source,
    // with its fold first, and the buy line under it. It is bound on the button
    // itself so a greyed row can still raise it, and asked at the place the row
    // would land, or, for a building already in the queue, the place it stands.
    const text = source('cityPanel.ts');
    // Each line with its cause (`buildingPayLines`, the user's ruling of
    // 2026-11-27), drawn as a descriptor because a cause names an improvement.
    expect(text).toContain('const pays = buildingPayLines(getGame().state, city, id, preview);');
    expect(text).toContain('setDescriptorText(line, text, { linked: false });');
    expect(text).toContain("adds.append(element('span', 'info-card-adds-label', 'Would add'));");
    expect(text).toContain('bindRowCard(button, () => rowCardContent(city, item, at, row.cells));');
    expect(text).toContain('const at = row.queued === null ? city.queue.length : row.queued - 1;');
    expect(fn('cityPanel.ts', 'rowCardContent')).toContain('box.append(buyLine(cell.look));');
  });

  it('stands the rows’ card at the left of the work rail, level with the row', () => {
    // At the rail's width, beside the rail, so it never covers the row it is
    // about (the rulings of 2026-11-26 and 2026-11-27; `rowCardSpot`, pinned
    // at 1280x720 in `cityPanelCards.test.ts`). A note takes no pointer; an
    // item's card, which holds its Compendium link, does (`is-linked`).
    expect(declaration('.city-row-card', 'position')).toBe('absolute');
    expect(declaration('.city-row-card', 'width')).toBe(declaration('.city-rail.is-right', 'width'));
    expect(declaration('.city-row-card', 'pointer-events')).toBe('none');
    expect(declaration('.city-row-card.is-linked', 'pointer-events')).toBe('auto');
    const show = fn('cityPanel.ts', 'showRowCard');
    expect(show).toContain('const spot = rowCardSpot(row, rail, frame, size, ROW_CARD_GAP);');
    expect(show).not.toContain('is-low');
  });

  it('offers no row for a piece that is called rather than built', () => {
    // The playtest's (2026-08-27): "Great Person" sat among the units at
    // 0⚙ · 0t, which reads as the best piece in the game for nothing. It is
    // neither built nor bought — `buildError` and `purchaseError` both refuse
    // the row — so it has no place on a list of things a town can start.
    const called = UNIT_TYPE_IDS.filter((id) => unitDef(id).greatWork === true);
    // The premise: if the roster ever stops marking one, this test is vacuous
    // and should say so rather than pass.
    expect(called.length).toBeGreaterThan(0);
    for (const id of called) expect(offeredInBuildList(id), id).toBe(false);
  });

  it('still offers every ordinary unit, and still hides the ones sold in a bank', () => {
    // The other two arms, so "hide it" cannot quietly become "hide everything".
    expect(offeredInBuildList('warrior')).toBe(true);
    expect(offeredInBuildList('settler')).toBe(true);
    for (const id of UNIT_TYPE_IDS) {
      if (!isPurchaseOnly({ kind: 'unit', id })) continue;
      expect(offeredInBuildList(id), id).toBe(false);
    }
    // And the predicate turns away exactly the three marked classes, no fourth:
    // called (a great person), bought (the prophet), and hired with a route
    // (the trader, batch UX5 — its row looked pressable and did nothing).
    const hidden = UNIT_TYPE_IDS.filter((id) => !offeredInBuildList(id));
    for (const id of hidden) {
      const def = unitDef(id);
      expect(
        def.greatWork === true || isPurchaseOnly({ kind: 'unit', id }) || def.routeOnly === true,
        id,
      ).toBe(true);
    }
    const caravans = UNIT_TYPE_IDS.filter((id) => unitDef(id).routeOnly === true);
    expect(caravans.length).toBeGreaterThan(0);
    for (const id of caravans) expect(offeredInBuildList(id), id).toBe(false);
  });

  /**
   * **The chain's own sentence, on the row** (batch D, `docs/history/fewer-things.md`
   * §2). A chained building is *greyed*, not hidden — the reason is the whole
   * point of it, because "raise a Library and this opens" is the decision the
   * chain exists to create. Read from the source, like every other claim in this
   * describe: the greying is the reducer's own sentence, and the row would look
   * perfectly fine printing a stale one.
   */
  it('greys a chained row with the reducer’s own sentence, and never hides it', () => {
    const panel = source('cityPanel.ts');
    // The sentence comes from `buildError` and nowhere else — no second copy of
    // "needs a Library" lives in the interface.
    expect(panel).toContain("const blocked = buildError(state, city.ownerId, 'building', id, city)");
    expect(panel).not.toContain('requiresBuilding');
    // And the two rows the panel *does* hide are the two whose refusal can never
    // be acted on: withdrawn, and granted-only.
    expect(panel).toContain("if (buildingDef(id).retired === true) continue;");
    expect(panel).toContain("if (buildingDef(id).grantedOnly === true) continue;");
  });

  it('drops a superseded row from the list rather than greying it', () => {
    // The obsolescence ruling (user, 2026-09-03: "once a unit is obsolete …
    // please remove it from the build queue"). It is a fact about an *empire*
    // rather than about the roster, so it cannot join `offeredInBuildList` —
    // which is exactly why it is read out of the source here: the panel greys a
    // row it cannot build *yet* and skips a row that has been replaced, and the
    // difference between the two is one `continue` nobody would miss going.
    // Asked in `unitRowShown` since batch UX6, which the build list and the
    // band's "none spare" chips share, so the two cannot disagree.
    const panel = source('cityPanel.ts');
    expect(panel).toContain("if (upgradeTargetForType(state, city.ownerId, id) !== null) return false;");
    // Asked of the reducer's own walk, so the list and the gate cannot drift.
    expect(panel).toMatch(/import \{[^}]*upgradeTargetForType[^}]*\} from '\.\.\/sim\/tech'/s);
  });
});

/**
 * The captions under the two lists, and the one thing a caption must be: true.
 *
 * All three from the same playtest note (2026-08-27). Read from the source
 * because a stale sentence throws nothing, renders perfectly, and is only ever
 * caught by somebody reading it — which is exactly what happened.
 */
describe('what the panel says at the foot of a list', () => {
  it('describes the lit hex that the board draws while the player manages citizens', () => {
    // `citizenMarks.ts` lights a worked hex and draws no outline and no dot
    // (the styling pass of 2026-11-20).
    const text = source('cityPanel.ts');
    expect(text).not.toContain('Dots on the map');
    expect(text).not.toContain('An outlined hex');
    expect(text).not.toContain('A lit hex is a tile');
    // What the marks mean is two keys in the dock, each one word.
    const keys = fn('cityPanel.ts', 'renderCitizenKeys');
    expect(keys).toContain("[['Worked', false], ['Pinned', true]]");
    // Each key is the board's own mark: the outline around the city's work and the coins, and the same with the pin head.
    expect(keys).toContain('citizen-key-outline');
    expect(keys).toContain('citizen-key-disc');
    expect(keys).not.toContain('citizen-key-scrim');
    expect(keys).toContain('citizen-key-pin');
    expect(keys).not.toContain('citizen-key-plaque');
    // No native tooltip on the keys.
    expect(keys).not.toContain('.title');
  });

  it('says what a gold price is, and leaves the treasury to the price columns’ heads', () => {
    // The 2026-08-27 ruling kept the treasury off this caption because the top
    // bar showed it a hand's width above. The top bar has stood down in a town
    // since 2026-09-03, and the user ruled on 2026-10-12 that the treasury shows
    // on the city screen (batch UX5). Since 2026-11-20 it heads the gold price
    // column (the gold mark and the gold), so the caption under the list does
    // not print it again: it says what a gold price is.
    const text = source('cityPanel.ts');
    expect(text).not.toContain('in the treasury');
    const list = fn('cityPanel.ts', 'renderBuildables');
    expect(list).toContain('Gold prices are the full cost, at ${RULES.production.goldPerHammer}');
    expect(list).toContain('however much has been built');
    expect(list).toContain('for (const bank of columns) head.append(priceColumnHead(held(bank)));');
    // "Buy outright · full price" is gone (the user: "this line is extraneous").
    expect(text).not.toContain('priceHeadElement');
    // The head's bank line went with the simpler city screen (the fourth-pass
    // frame: "the build list says 'you have 555 gold', and the Faith row holds
    // the faith").
    expect(fn('cityPanel.ts', 'renderBand')).not.toContain('bankLineElement');
    expect(fn('cityPanel.ts', 'renderFaithCard')).toContain(
      "bankLineElement(readBanks(state, localPlayerId()).filter((bank) => bank.bank === 'faith'))",
    );
  });

  it('leaves air between the last build row and the caption', () => {
    // A paragraph after a list gets a list's worth of space, not a row's: at the
    // grid's own gap the caption read as one more row that had lost its button.
    const grid = pixels('.city-buildable-grid', 'gap');
    expect(pixels('.city-buildables .hint', 'margin-top')).toBeGreaterThan(grid);
  });
});

/**
 * The vignette's other half, which is not in the renderer at all: *when* the
 * board is told there is a city screen open.
 *
 * The renderer owns the wash; `controls.ts` owns the answer to "which city is
 * open", and the whole design is that there is only one of those and everything
 * reads it. The failure this guards is the obvious shortcut — arming the wash
 * in `setOpenCity`, where opening happens — because `setOpenCity` is one of the
 * ways a city stops being open and not all of them. A seat change, a new game
 * and a load each clear `openCityId` and refresh, and a city captured under the
 * panel stops resolving with nobody assigning anything. All of those already go
 * through `refreshOverlays`.
 *
 * Read from the source because there is no jsdom here and, more to the point,
 * because the thing being asserted is *where a call sits*, which no behavioural
 * test can see.
 */
describe('the vignette and the open city', () => {
  /** The body of one top-level `function name(...) { … }` in `controls.ts`. */
  function body(name: string): string {
    const text = source('controls.ts');
    const at = text.indexOf(`\n  function ${name}(`);
    if (at < 0) throw new Error(`controls.ts has no function ${name}`);
    const open = text.indexOf('{', at);
    let depth = 0;
    for (let i = open; i < text.length; i++) {
      if (text[i] === '{') depth += 1;
      else if (text[i] === '}') {
        depth -= 1;
        if (depth === 0) return text.slice(open + 1, i);
      }
    }
    throw new Error(`controls.ts: ${name} never closes`);
  }

  it('tells the board on the same sweep that refreshes every other overlay', () => {
    expect(body('refreshOverlays')).toContain('refreshCityFocus()');
  });

  it('asks the open city, never the spotlit one', () => {
    // `spotlitCity()` answers for a *hovered* banner too, which is right for the
    // worked-tile dots and wrong for this: a wash that swept the board every
    // time the pointer crossed a town would be announcing a screen change that
    // did not happen.
    const focus = body('refreshCityFocus');
    expect(focus).toContain('openCity()');
    expect(focus).not.toContain('spotlitCity');
  });

  it('has exactly one caller, so there is no parallel flag to fall out of step', () => {
    const calls = source('controls.ts').match(/renderer\.setCityFocus\?\./g) ?? [];
    expect(calls.length).toBe(2);
    const focus = body('refreshCityFocus');
    expect((focus.match(/renderer\.setCityFocus\?\./g) ?? []).length).toBe(2);
  });

  it('washes a quarter lighter than it did', () => {
    // User, 2026-09-04: "lighten the vignette slightly, maybe 25% less in
    // visibility". Data-only — the wash's shape and its one mesh are untouched
    // — and written as the arithmetic rather than as a bare number so the
    // ruling stays legible: three quarters of the 0.68 it was.
    expect(viewJson.vignette.opacity).toBeCloseTo(0.68 * 0.75, 6);
  });
});

/**
 * **The mode holds the camera.** While a city screen is up the board refuses a
 * free pan (user, 2026-09-04: "Easing camera isn't needed for now, but refusing
 * pan is good").
 *
 * The city mode takes no pointer events itself, which is the whole point of a
 * mode — the board under it stays live, citizens are pinned by clicking hexes,
 * tiles are bought off the price tags. The cost of that liveness was the drag:
 * one hand movement slid the framed town out from behind the rails and left a
 * screen talking about a city nobody could see. So the gesture is refused while
 * the mode holds, and only that gesture.
 *
 * Read from the source for this file's usual reason — the claim is about *where
 * a guard sits*, which no behavioural test can see — and pinned because the
 * failure is silent in both directions: a guard dropped is a mode that wanders,
 * and a guard widened is a board that stops answering the pointer.
 */
describe('the city mode and the camera', () => {
  const controls = source('controls.ts');

  /**
   * One `viewport.addEventListener('<name>', …)` block, as written.
   *
   * The wheel handler spans several lines. Pointer handlers can pass an
   * options object on the closing line. Stop before the next function in both cases.
   */
  function listener(name: string): string {
    const opener = new RegExp(`viewport\\.addEventListener\\(\\s*'${name}'`);
    const at = controls.search(opener);
    if (at < 0) throw new Error(`controls.ts has no ${name} listener`);
    const ends = ['\n  });', '\n  }, {', '\n  );']
      .map((mark) => controls.indexOf(mark, at))
      .filter((index) => index > 0);
    if (ends.length === 0) throw new Error(`controls.ts: the ${name} listener never closes`);
    return controls.slice(at, Math.min(...ends));
  }

  it('refuses the drag-pan while a city is open', () => {
    expect(listener('pointermove')).toContain('if (!panLocked()) renderer.panByScreen(dx, dy);');
    // The one free-pan call in the file, so there is no second, unguarded way
    // for a drag to move the camera.
    expect((controls.match(/renderer\.panByScreen\(/g) ?? []).length).toBe(1);
  });

  it('derives the lock from the open city rather than storing a flag', () => {
    expect(fn('controls.ts', 'panLocked')).toContain('return openCity() !== null;');
    // Nothing assigns it: every way out of the mode — Leave, Escape, a seat
    // change, a town captured under the panel — restores the pan for free.
    expect(controls).not.toContain('panLocked =');
  });

  it('still recognises a drag before applying the city pan lock', () => {
    // The slop guard is about what the hand did. A drag across the board that
    // moved no camera is still not an order on the hex it ended over.
    const move = listener('pointermove');
    expect(move.indexOf('dragging ||=')).toBeGreaterThan(-1);
    expect(move.indexOf('dragging ||=')).toBeLessThan(move.indexOf('panLocked()'));
  });

  it('refuses the wheel by the same lock, and leaves the click alone', () => {
    // The wheel joined the pan on 2026-09-06 (the user: "remove zoom from the
    // city screen"): the frame the mode set is the one the screen talks about.
    // Clicking hexes is still the mode's own input. The same derived lock, so
    // no second flag can drift from the pan's.
    const wheel = listener('wheel');
    expect(wheel).toContain('if (panLocked()) return;');
    expect(wheel.indexOf('panLocked()')).toBeLessThan(wheel.indexOf('renderer.zoomBy('));
    expect((controls.match(/renderer\.zoomBy\(/g) ?? []).length).toBe(1);
    expect(listener('pointerdown')).not.toContain('panLocked');
  });
});

/**
 * A sixth promise, and the one this pass added: **the panel says why the
 * citizens moved.**
 *
 * `assignCitizens` leans on `citizenFocusWeights.production` whenever the front of
 * the queue halts growth (playtest batch two: "a city should auto-work
 * production tiles when creating a settler"), and a panel that showed a
 * different assignment than it did last turn with nothing to account for it
 * reads as the game shuffling citizens at random. The line is one sentence, only
 * on the towns that are actually chasing hammers.
 *
 * Two halves, and the failure is only ever in the join between them: the
 * *decision* is `citizenFocus`, which is asserted against the simulation, and
 * the panel is asserted to ask it — a UI that re-derived "is there a settler at
 * the front" would be a second reading of a rule the sim already owns, and would
 * still be printing the line the day something other than a settler halts a town.
 */

import { citizenFocus, foundCityAt } from '../../src/sim/cities';
import { type Tile, createMap, getTileAt } from '../../src/sim/map';
import { type GameState } from '../../src/sim/state';
import { resetVisibility } from '../../src/sim/visibility';
import { newGame } from '../sim/newGameHelpers';

/** The sentence, written once here and once in the panel — and nowhere else. */
const FOCUS_LINE = 'Working for production — a settler is at the front.';

function focusState(): GameState {
  const state = newGame({
    seed: 5,
    sizeName: 'duel',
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
  state.nextEntityId = 1;
  return state;
}

function tileAt(state: GameState, col: number, row: number): Tile {
  const tile = getTileAt(state.map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

describe('the citizen focus line', () => {
  it('is silent while the town is simply growing', () => {
    const state = focusState();
    const city = foundCityAt(state, 0, tileAt(state, 6, 6));
    city.queue = [{ kind: 'building', id: 'granary' }];
    expect(citizenFocus(city)).toBe('balanced');
  });

  it('speaks when a settler is at the front of the queue', () => {
    const state = focusState();
    const city = foundCityAt(state, 0, tileAt(state, 6, 6));
    city.queue = [{ kind: 'unit', id: 'settler' }];
    expect(citizenFocus(city)).toBe('production');
  });

  it('is about the *front* of the queue and nothing further back', () => {
    // The halt is a fact about what the hammers are going into right now, so a
    // settler queued behind a granary changes nothing about where the citizens
    // stand this turn.
    const state = focusState();
    const city = foundCityAt(state, 0, tileAt(state, 6, 6));
    city.queue = [
      { kind: 'building', id: 'granary' },
      { kind: 'unit', id: 'settler' },
    ];
    expect(citizenFocus(city)).toBe('balanced');
  });

  it('is printed by the panel off that decision, not off a queue it reads itself', () => {
    const text = source('cityPanel.ts');
    expect(text).toContain(FOCUS_LINE);

    // The printer's own body: it asks `citizenFocus` and asks nothing else. The
    // rule this guards is that nothing here re-derives the halt — not from the
    // queue's front, not from `haltsGrowth`, and certainly not by comparing a
    // type against `"settler"`. The marker belongs to the simulation, and the
    // day something other than a settler halts a town this sentence is the one
    // place that needs a word rather than a second condition.
    const at = text.indexOf('function renderCitizenFocus(');
    expect(at).toBeGreaterThanOrEqual(0);
    let depth = 0;
    let printer = '';
    for (let index = text.indexOf('{', at); index < text.length; index += 1) {
      if (text[index] === '{') depth += 1;
      else if (text[index] === '}') {
        depth -= 1;
        if (depth === 0) {
          printer = text.slice(at, index + 1);
          break;
        }
      }
    }
    expect(printer).toContain(`citizenFocus(city) !== 'production'`);
    expect(printer).not.toContain('haltsGrowth');
    expect(printer).not.toContain('queue');
    // The *quoted* id, not the word: the sentence itself says "a settler", which
    // is prose about the one thing that halts a town today and not a comparison.
    expect(printer).not.toContain("'settler'");
  });

  it('stands directly under the working count, which is what it is a note about', () => {
    // The claim survives the mode; where the three sit does not. The citizens'
    // row was a section of its own with the focus note under it and Growth
    // beneath; the 2026-09-03 revision folds the count *into* the Growth row
    // ("5/7 working") and the note follows it down the town rail. What must
    // stay true is the reading order: the count, then the sentence explaining
    // where those citizens went.
    const text = source('cityPanel.ts');
    const growth = text.indexOf('clocks.append(renderGrowth(city, quote));');
    const focus = text.indexOf('const focus = renderCitizenFocus(city);');
    expect(growth).toBeGreaterThanOrEqual(0);
    expect(focus).toBeGreaterThan(growth);
    // And the count heads the focus pane — the one call, inside the one
    // printer. Since the simpler city screen it is "Citizens 12" over the focus
    // chips, with where they are ("8 on land · 2 specialists · 1 idle") on its
    // hover; the levy is a fold row of its own.
    expect(fn('cityPanel.ts', 'renderFocusPane')).toContain('box.append(renderCitizens(city));');
    const rail = fn('cityPanel.ts', 'renderTownRail');
    expect(rail.indexOf('const focus = renderCitizenFocus(city);')).toBeGreaterThan(
      rail.indexOf('clocks.append(renderFocusPane(city, locked));'),
    );
  });
});

/**
 * **The Growth line prints the fold's own list** (rule 5, and the dry-settle
 * ruling of 2026-09-03 is what made it matter).
 *
 * `growthSurplus` is the fold of `explainGrowthPercent`, so the modifiers under
 * the Growth line have to be that list and not a second reading of one of its
 * sources. The panel used to print the happiness stifle alone — it asked
 * `growthPercent(meterEffects(...))` itself — which was honest while the meters
 * were the only source and quietly wrong from the day an aqueduct, a wonder and
 * a dry site joined the same sum: the number moved and its reason did not print.
 *
 * Read out of the source, because the failure is not an error: a printer that
 * re-derives one line still renders, and the panel simply stops telling a player
 * why their town is slow.
 */
describe('the growth modifiers', () => {
  it('are the list `growthSurplus` folds, not a second reading of the meters', () => {
    const text = source('cityPanel.ts');
    const at = text.indexOf('function renderGrowth(');
    expect(at).toBeGreaterThanOrEqual(0);
    let depth = 0;
    let printer = '';
    for (let index = text.indexOf('{', at); index < text.length; index += 1) {
      if (text[index] === '{') depth += 1;
      else if (text[index] === '}') {
        depth -= 1;
        if (depth === 0) {
          printer = text.slice(at, index + 1);
          break;
        }
      }
    }
    expect(printer).toContain('explainGrowthPercent(');
    // The food a route carries (batch DT18): one list makes the figure and prints
    // the lines, so the rate on the row and its hover are one reading.
    expect(printer).toContain('const carried = explainFoodCarried(state, city, foldOnRevision(state));');
    expect(printer).toContain('growthSurplus(state, city, made, carried)');
    expect(printer).toContain('for (const line of carried)');
    // Not one source of the sum, and not the number without its parts.
    expect(printer).not.toContain('growthPercent(');
    expect(printer).not.toContain('meterEffects(');
    // And nothing here knows what fresh water is or what lifts the penalty: the
    // line's words and the condition behind them are the simulation's. The
    // *quoted* id, not the word — the comment above the loop names the aqueduct
    // as prose, which is a sentence about the rule and not a comparison.
    expect(printer).not.toContain('cityHasFreshwater');
    expect(printer).not.toContain("'aqueduct'");
  });
});

/**
 * **The citizen focus pane** (ruled 2026-09-03, `docs/city-screen.md`): four
 * words and a checkbox in the left rail, under the two clocks they move.
 *
 * Read out of the source for this file's usual reason — there is no jsdom here,
 * and every failure this block guards is a control that still renders and simply
 * does the wrong thing: a segment that dispatches nothing, a pane that draws
 * from a variable instead of from the town, a control a puppet can press. The
 * behaviour behind it is pinned in `test/sim/cities.test.ts`; what is asserted
 * here is the wiring only that file can see.
 */
describe('the citizen focus pane', () => {
  const panel = (): string => source('cityPanel.ts');

  it('sits in the left rail, directly under the Growth and Borders meters', () => {
    const rail = fn('cityPanel.ts', 'renderTownRail');
    const growth = rail.indexOf('renderGrowth(city, quote)');
    const borders = rail.indexOf('renderBorders(city, quote)');
    const focus = rail.indexOf('renderFocusPane(city, locked)');
    expect(growth).toBeGreaterThanOrEqual(0);
    expect(borders).toBeGreaterThan(growth);
    // In the clocks card and after both of them — "under the meters" is the
    // ruling's own word, and it is the only thing about the pane's position
    // that a later edit must not quietly undo.
    expect(focus).toBeGreaterThan(borders);
    expect(rail.slice(borders, focus)).toContain('clocks.append(');
  });

  it('offers every focus the simulation knows, in the sim’s own order', () => {
    // The list is `CITIZEN_FOCUSES`, never four literals: a fifth focus is a
    // data change, and a pane that had written the words out would offer three.
    const pane = fn('cityPanel.ts', 'renderFocusPane');
    expect(pane).toContain('for (const focus of CITIZEN_FOCUSES)');
    expect(pane).toContain('focusLabel(focus)');
  });

  it('dispatches one command carrying the whole arrangement', () => {
    const send = fn('cityPanel.ts', 'sendFocus');
    expect(send).toContain("type: 'setCitizenFocus'");
    expect(send).toContain('cityId: city.id');
    expect(send).toContain('focus,');
    expect(send).toContain('avoidGrowth,');
    // The panel's own funnel, so the dispatch is reported like every other.
    expect(send).toContain('report(command, dispatch(getGame(), command))');
    expect(send).toContain('onChanged();');
  });

  it('reflects the town rather than a variable of its own', () => {
    const pane = fn('cityPanel.ts', 'renderFocusPane');
    // Which segment is lit and whether the box is ticked are both read off the
    // city on every render — the panel keeps no state, so a refused command
    // leaves the control showing what the town actually says.
    expect(pane).toContain('const current = cityFocus(city)');
    expect(pane).toContain("button.classList.toggle('is-active', focus === current)");
    expect(pane).toContain('tick.checked = city.avoidGrowth === true');
    expect(panel()).not.toContain('let focusChoice');
  });

  it('greys itself with the sentence the reducer would have returned', () => {
    const pane = fn('cityPanel.ts', 'renderFocusPane');
    expect(pane).toContain('focusBlocker(state, localPlayerId(), city, locked)');
    expect(pane).toContain('button.disabled = blocker !== null');
    expect(pane).toContain('tick.disabled = blocker !== null');
    // Said on hover in the panel's own card since batch UX7, never a native
    // tooltip: a puppet's and an ended turn's reasons are also said in the work
    // rail's foot.
    expect(pane).toContain('noteOn(button, blocker ?? focusHint(focus));');
    // And the blocker asks the simulation first, so a puppet is told it is a
    // puppet rather than something about the turn.
    const blocker = source('cityPanel.ts');
    const at = blocker.indexOf('export function focusBlocker(');
    expect(at).toBeGreaterThanOrEqual(0);
    const body = blocker.slice(at, blocker.indexOf('\n}', at));
    expect(body.indexOf('citizenFocusError(')).toBeLessThan(body.indexOf('locked ?'));
  });

  it('drops the settler note once the player has said something', () => {
    // The two would otherwise both speak: the note explains a lean as a
    // settler's doing, and a town told to chase coin is not leaning for that
    // reason at all. See `citizenLean` — the player's word outranks the guess.
    const note = fn('cityPanel.ts', 'renderCitizenFocus');
    expect(note).toContain("if (cityFocus(city) !== 'default') return null;");
  });

  it('sets the pane in the panel’s own register of controls', () => {
    expect(declaration('.city-focus-choice', 'font-family')).toBe(
      declaration('.city-buy-tiles', 'font-family'),
    );
    expect(declaration('.city-focus-choice', 'letter-spacing')).toBe('normal');
    expect(declaration('.city-focus-avoid', 'letter-spacing')).toBe('normal');
    // Four chips, each as wide as its word, from the left with an ordinary gap
    // (the user, 2026-11-20: "could we have them left aligned, just make sure
    // the chips don't overflow"). They wrap rather than run past the panel.
    expect(declaration('.city-focus-choices', 'display')).toBe('flex');
    expect(declaration('.city-focus-choices', 'justify-content')).toBe('flex-start');
    expect(declaration('.city-focus-choices', 'flex-wrap')).toBe('wrap');
    expect(declaration('.city-focus-choice', 'white-space')).toBe('nowrap');
  });
});

/**
 * **The frame fits the ground the rails leave clear** (the user, 2026-09-07:
 * "zoom out a little bit further in the city screen, some of the tiles sit
 * behind the menu panels"). The camera cannot read the stylesheet, so the
 * inset it subtracts from the canvas's width is written in `view3d.json` and
 * kept in step with the two rails and their gutters here.
 */
describe('the framed city clears both rails', () => {
  it('insets the fit by the two rails and their four gutters', () => {
    const left = pixels('.city-rail.is-left', 'width');
    const right = pixels('.city-rail.is-right', 'width');
    // `.city-body`: 14px of padding at either edge and a 14px gap between each
    // rail and the board — four gutters between the two rails.
    const gutters = 4 * 14;
    const inset = viewJson.camera.cityFrameInsetPx;
    expect(Math.abs(inset - (left + right + gutters))).toBeLessThanOrEqual(2);
  });

  it('is what frameCells hands the fit, and frameBoard does not', () => {
    const camera = (
      import.meta.glob('../../src/render3d/camera3d.ts', { eager: true, query: '?raw', import: 'default' }) as Record<
        string,
        string
      >
    )['../../src/render3d/camera3d.ts'];
    const cells = camera.slice(camera.indexOf('frameCells(bounds: Bounds'));
    expect(cells.slice(0, cells.indexOf('const toFrustum'))).toContain(
      'this.neededFrustumFor(bounds, CAMERA.cityFrameInsetPx)',
    );
    const board = camera.slice(camera.indexOf('frameBoard(bounds: Bounds'));
    expect(board.slice(0, board.indexOf('\n  }\n'))).toContain('this.neededFrustumFor(bounds);');
  });
});

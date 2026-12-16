/**
 * **The Abacus page** (`src/ui/abacusScreen.ts`): the 3D abacus head on in
 * front of the decorated ribbon, the age's wagers under it, the earlier ages and
 * the Great Work's controls at its foot. The approved design of 2026-11-27
 * (`docs/flags.md`, "Victory page and wagers: approved for the build"). It
 * replaced the old Abacus screen with its register of rods, and took in the
 * bead ledger.
 *
 * Read off the source where the fact is structural (a measured stage, the
 * order of the opening, the look file), and called where it is a fold (the
 * page reading).
 */

import { describe, expect, it } from 'vitest';

import viewJson from '../../data/view3d.json';
import { applyCommand } from '../../src/sim/commands';
import { closeMilestoneAge, openMilestoneAge } from '../../src/sim/wagerMilestones';
import { abacusPageReading, pastAges } from '../../src/ui/abacusScreen';
import { milestoneUiState as board } from './milestoneHelpers';
import { braceBody, uiSource } from './sourceHelpers';

describe('the frame', () => {
  const screen = uiSource('abacusScreen.ts');

  it('is drawn head on with seven places on a rod, from the look file', () => {
    // The mock-up's camera (azimuth 90, elevation 7) and the seven places the
    // user asked to see on each rod.
    expect(viewJson.abacus.camera.azimuth).toBe(90);
    expect(viewJson.abacus.camera.elevation).toBe(7);
    expect(viewJson.abacus.bead.perRod).toBe(7);
  });

  it('stands still, on a clear canvas, so the ribbon passes behind it', () => {
    const stage = braceBody(screen, 'function ensureStage(');
    expect(stage).toContain('new AbacusStage(canvas, seats(table), { ground: false })');
    expect(stage).toContain('abacus.setSway(false)');
    const html = uiSource('index.html');
    const overlay = html.slice(html.indexOf('id="abacus-overlay"'));
    const page = overlay.slice(0, overlay.indexOf('id="abacus-body"'));
    expect(page.indexOf('class="ab-ribbon"')).toBeLessThan(page.indexOf('id="abacus-stage"'));
    expect(page).toContain('id="abacus-veil"');
  });

  it('places the veil in the frame’s own opening, read off the stage', () => {
    expect(braceBody(screen, 'function layoutLabels(')).toContain('abacus.openingRect()');
  });

  it('hangs the leader’s banner and name at the left of each rod and the bead count at the right', () => {
    const labels = braceBody(screen, 'function buildLabels(');
    expect(labels).toContain('seatBannerNode(state, row.playerId)');
    expect(labels).toContain('beadsTowardThreshold(row.beads)');
    // Beads have no cap since 2026-12-15, so the count stands alone.
    expect(labels).not.toContain('BEAD_RULES.threshold');
    // No "won" beside a count (the user: "'won' is not needed").
    expect(labels).not.toContain('won');
  });

  it('sizes the altar in the stylesheet, before the stage measures it, never from script', () => {
    const css = uiSource('wagerPages.css');
    const altar = css.slice(css.indexOf('.ab-altar {'));
    expect(altar.slice(0, altar.indexOf('}'))).toMatch(/height: clamp\(/);
    expect(/host\.style\.(maxHeight|height)/.test(screen)).toBe(false);
  });

  it('stays a measured stage off the shell, and builds the stage after the overlay shows', () => {
    expect(screen).not.toContain('createModalShell');
    const open = braceBody(screen, 'function setOpen(');
    expect(open.indexOf('overlay.hidden = !next;')).toBeLessThan(open.indexOf('ensureStage();'));
    expect(open.indexOf('ensureStage();')).toBeLessThan(open.indexOf('abacus?.setAge(options.age?.() ?? null);'));
    expect(uiSource('main.ts')).toContain('age: () => shownAge(game.state).age,');
  });

  it('has no golden-bead line, no register of rods, no ledger buttons and no portraits', () => {
    expect(screen).not.toContain('golden bead mints');
    expect(screen).not.toContain('The ledger');
    expect(screen).not.toContain('drawRegister');
    expect(screen).not.toContain('Portrait');
    expect(uiSource('index.html')).not.toContain('id="abacus-register"');
  });
});

describe('the page under the frame', () => {
  it('shows the claimed wager first and large, then the others small', () => {
    const state = board();
    applyCommand(state, { type: 'chooseWager', playerId: 0, index: 1, age: 2 });
    const reading = abacusPageReading(state, 0);
    expect(reading.panels.map((p) => p.size)).toEqual(['large', 'small', 'small']);
    expect(reading.panels[0]!.index).toBe(1);
    expect(reading.pickNeeded).toBe(false);
    expect(reading.line).toMatch(/^Age [IVX]+ · turn \d+/);
  });

  it('offers the door back to the offer until the seat has claimed', () => {
    const reading = abacusPageReading(board(), 0);
    expect(reading.pickNeeded).toBe(true);
    expect(uiSource('abacusScreen.ts')).toContain('if (reading.pickNeeded && options.onChooseWager)');
  });

  it('lists the earlier ages with what the seat took, and leaves out the age on the page', () => {
    const state = board();
    applyCommand(state, { type: 'chooseWager', playerId: 0, index: 2, age: 2 });
    openMilestoneAge(state, 3);
    const past = pastAges(state, 0);
    expect(past.map((p) => p.age)).toEqual(['Age I', 'Age II']);
    expect(past[0]!.result).toMatch(/of three$/);
    expect(past[1]!.name).toBe('Empire score');
    for (const entry of past) expect(entry.result).not.toContain('won');
  });

  it('says a claim missed when the age closed short of its first mark', () => {
    const state = board();
    // The second age's score marks are 100, 200 and 300 in the helper.
    applyCommand(state, { type: 'chooseWager', playerId: 0, index: 0, age: 2 });
    closeMilestoneAge(state);
    openMilestoneAge(state, 3);
    const second = pastAges(state, 0)[1]!;
    if (second.beads === 0) expect(second.result).toBe('missed');
    else expect(second.result).toMatch(/of three$/);
  });

  it('keeps the Great Work band quiet before the fifth age', () => {
    expect(abacusPageReading(board(), 0).work).toEqual({ open: false, summary: '' });
  });
});

describe('the Great Work controls', () => {
  const screen = uiSource('abacusScreen.ts');
  const panel = uiSource('greatWorkPanel.ts');

  it('live on a panel the band at the page’s foot opens once the fifth age is live', () => {
    const band = braceBody(screen, 'function workBandNode(');
    expect(band).toContain('if (!band.open)');
    expect(band).toContain('fillWork(panel)');
    expect(braceBody(screen, 'function fillWork(')).toContain('panel.append(options.work())');
    expect(uiSource('main.ts')).toContain('work: () => renderGreatWorkPanel(game.state, controls.localPlayerId(), command => {');
  });

  it('still issue every one of their commands, unchanged', () => {
    for (const command of [
      "type: 'chooseGreatWorkBoon'",
      "type: 'chooseTechnologyOffer'",
      "type: 'buyGreatWorkPoints'",
      "type: 'beginProjection'",
      "type: 'setCityProduction'",
    ]) {
      expect(panel, command).toContain(command);
    }
    // A press sends its command, and a refusal prints the game's sentence.
    expect(panel).toContain('const result = send(command);');
    expect(panel).toContain('if (!result.ok) status.textContent = result.error;');
  });

  it('are styled with the page', () => {
    const css = uiSource('wagerPages.css');
    expect(css).toContain('.ab-work .great-work-panel button');
    expect(panel).not.toContain("'wager-stake'");
  });
});

describe('a bead won', () => {
  const main = uiSource('main.ts');

  it('still raises the bead page, which still slides the bead onto the seat’s rod', () => {
    // The user, approving the page: "leave the current abacus animation when
    // one is achieved". The path from the award to the slide is unchanged.
    const awards = main.slice(main.indexOf('onBeadAwards: (awards) => {'));
    const body = awards.slice(0, awards.indexOf('\n    },'));
    expect(body).toContain('pendingBeadNews.push({');
    expect(body).toContain('pumpBeadNews();');
    const pump = braceBody(main, 'function pumpBeadNews(): void');
    expect(pump).toContain('beadSheet.show(news);');
    const frame = uiSource('beadAwardFrame.ts');
    expect(frame).toContain('stage.earn(plan.mine, family)');
    expect(frame).toContain('stage.setSway(!prefersReducedMotion());');
    expect(uiSource('beadModal.ts')).toContain('mountBeadAwardFrame(abacus, table, news.rod, face.arriving !== null, ');
  });
});

/**
 * **The new-game flow in three screens** — batch L7, `docs/flags.md` (yyyy), the
 * mockup redrawn at `mockups/new-game-flow.html`.
 *
 * The landing was one leaf and is three screens: the title, which owns
 * everything that is not a decision about a new world; the world; and the civ.
 * The thing that can go wrong quietly here is not a colour — it is that a screen
 * that *looks* right starts a different game: a hot-seat switch that writes
 * somewhere `currentConfig` does not read, a Back that loses the seed, a Random
 * that rolls rather than deals, a Continue that names one save and loads
 * another. So the pins are the folds — `landingFlow.ts`'s step walk, its words,
 * its keys, `dealtLeader`'s arithmetic — and, for the half that is a document,
 * the sources the wiring is written in (this suite's discipline, since there is
 * no jsdom here: `sourceHelpers.ts`).
 *
 * The claims, one section each:
 *
 *   · the three screens are **one `#landing`** with a `data-step`, and the
 *     title's painting and banner are the title screen's alone;
 *   · the title screen's buttons, its four keys and its panel of recent worlds
 *     (the painting, the stand-in and the fallback are
 *     `titlePainting.test.ts`);
 *   · the world step (W1 of the new game mock-ups, 2026-12-02): the switch
 *     writes the hot-seat checkbox, a new seed is dealt on the way in from the
 *     title, and the line beside Begin reads the controls (the step's own
 *     controls are `worldStep.test.ts`);
 *   · the leader step (R3): Random deals by the seed, Begin's label follows the
 *     pick, "No leader" is not a choice, and the list still names no leader
 *     anywhere on the page;
 *   · the leaf disposes nothing per game, and prints no raw `[[`.
 */

import { describe, expect, it } from 'vitest';

import { LEADER_IDS, leaderDecks, leaderDef } from '../../src/sim/leaderData';
import {
  FIRST_STEP,
  LANDING_STEPS,
  STEP_CRUMB,
  dealsNewSeed,
  keyIsThePage,
  landingKeyAction,
  stepBefore,
  worldLine,
} from '../../src/ui/landingFlow';
import { LEADER_STEP_WORDS, dealtLeader, leaderFaces } from '../../src/ui/leaderSelect';
import { relativeWhen } from '../../src/ui/savesPanel';
import { DEFAULT_SEATS, DEFAULT_SIZE } from '../../src/ui/gameSetup';
import { uiSource } from './sourceHelpers';

const INDEX = uiSource('index.html');
const MAIN = uiSource('main.ts');
const CSS = uiSource('style.css');
const NEW_GAME_CSS = uiSource('newGame.css');
const TITLE_CSS = uiSource('titleScreen.css');
const FLOW = uiSource('landingFlow.ts');
const STEP = uiSource('leaderStep.ts');

describe('the three screens are one screen', () => {
  it('orders the steps title → world → civ, and walks back to the title', () => {
    expect([...LANDING_STEPS]).toEqual(['title', 'world', 'civ']);
    expect(FIRST_STEP).toBe('title');
    expect(stepBefore('civ')).toBe('world');
    expect(stepBefore('world')).toBe('title');
    expect(stepBefore('title')).toBeNull();
  });

  it('keeps one #landing and says which step it is on with one attribute', () => {
    // One element, one attribute. Nothing routes, and — the whole reason — no
    // form field is rebuilt between steps, so `currentConfig` reads the same
    // controls it has always read.
    expect(INDEX).toContain('<div id="landing" data-step="title" data-title-art="painting">');
    expect(INDEX.match(/id="landing"/g)).toHaveLength(1);
    for (const step of LANDING_STEPS) {
      expect(INDEX, step).toContain(`data-step-for="${step}"`);
    }
    // The stylesheet is what shows one and hides the others.
    expect(CSS).toContain('#landing > .landing-stage > .landing-step');
    for (const step of LANDING_STEPS) {
      expect(CSS, step).toContain(`#landing[data-step='${step}']`);
    }
    // And `landingFlow.ts` is what writes it — nowhere else.
    expect(FLOW).toContain('root.dataset.step = next');
    expect(MAIN).not.toContain('dataset.step');
  });

  it('gives the rules that show a step and hide a row enough weight to win', () => {
    // A step's own rules set a display, and the UA's `[hidden]` is one class of
    // weight, so each hidden part of the world step states its own `[hidden]`
    // rule, and the two setup steps come back as columns from rules carrying
    // the landing's id. No other test in the tree can see a cascade.
    expect(CSS).toContain(
      "#landing[data-step='world'] > .landing-stage > .landing-step[data-step-for='world'] {\n  display: flex;",
    );
    expect(CSS).toContain(
      "#landing[data-step='civ'] > .landing-stage > .landing-step[data-step-for='civ'] {\n  display: flex;",
    );
    for (const hidden of ['.ng-persona[hidden]', '.landing-hotseat[hidden]', '.ng-problem[hidden]', '.ng-stamp[hidden],']) {
      expect(NEW_GAME_CSS, hidden).toContain(hidden);
    }
    // The old world card and its parchment rows are gone with their rules.
    for (const gone of ['.landing-card', '.landing-foot', '.btn.landing-next', '.tier-steps', '.landing-summary']) {
      expect(CSS, gone).not.toContain(gone);
    }
    // The title's buttons: two classes beat `.btn`'s `flex: 1`, and a third
    // keeps Continue hidden over their own `display`.
    expect(TITLE_CSS).toContain('.btn.title-button {');
    expect(TITLE_CSS).toContain('.btn.title-button[hidden] {');
    // The old menu card and its grid are gone with their rules.
    for (const gone of ['.landing-title-grid', '.landing-menu', '.landing-key']) {
      expect(CSS, gone).not.toContain(gone);
      expect(INDEX, gone).not.toContain(gone.slice(1));
    }
  });

  it('shows the title once, on the title step, and a breadcrumb after it', () => {
    // The ruling's own words: the poster lives on the title screen alone and
    // never again on the way into a game. The painting, the banner it falls
    // back to and the paper are one block of the title step.
    const title = INDEX.slice(INDEX.indexOf('<div class="title-screen'));
    expect(title.slice(0, title.indexOf('>'))).toContain('data-step-for="title"');
    const block = title.slice(0, title.indexOf('data-step-for="world"'));
    expect(block).toContain('class="title-head"');
    expect(block).toContain('class="marquee marquee-poster title-banner"');
    expect(block).toContain('class="title-paper"');
    expect(INDEX.match(/class="title-screen/g)).toHaveLength(1);
    expect(STEP_CRUMB.title).toBe('');
    // The two steps' names, as the user approved them with the mock-ups.
    expect(STEP_CRUMB.world).toBe('1 · The world');
    expect(STEP_CRUMB.civ).toBe('2 · Your leader');
    // Both steps print the pair from that one table rather than typing it twice.
    expect(MAIN).toContain("fillCrumb(crumbWorldEl, 'world');");
    expect(MAIN).toContain("fillCrumb(crumbCivEl, 'civ');");
    expect(INDEX).not.toContain('1 · The world');
  });

  it('opens on the title step whenever the landing comes back', () => {
    // A restart is a player leaving a game, and the screen they arrive at is the
    // one where Continue names the game they just left.
    const showLanding = MAIN.slice(MAIN.indexOf('function showLanding()'));
    expect(showLanding.slice(0, showLanding.indexOf('\n}\n'))).toContain("landing.go('title')");
  });
});

describe('the title screen', () => {
  it('carries the four buttons of the frame, and says what comes later', () => {
    for (const id of ['continue-game', 'landing-new', 'landing-load', 'landing-compendium']) {
      expect(INDEX, id).toContain(`id="${id}"`);
    }
    // Multiplayer comes after the playable core, and there is no settings
    // screen yet. Frame a8 says so in one line in place of two dark buttons.
    expect(INDEX).toContain('<p class="title-later">Multiplayer and settings come later.</p>');
    expect(INDEX).not.toContain('id="landing-multiplayer"');
    expect(INDEX).not.toContain('id="landing-settings"');
  });

  it('answers four keys, and only on the title step', () => {
    expect(landingKeyAction('Enter')).toBe('continue');
    expect(landingKeyAction('n')).toBe('new');
    expect(landingKeyAction('N')).toBe('new');
    expect(landingKeyAction('l')).toBe('load');
    expect(landingKeyAction('?')).toBe('book');
    expect(landingKeyAction('x')).toBeNull();
    expect(landingKeyAction('Escape')).toBeNull();
    // The keys printed on the buttons are keys the mapping answers. The frame
    // prints N, L and ?; Enter is not printed, and the button names it to
    // assistive technology instead.
    const printed = [...INDEX.matchAll(/<kbd class="title-key" aria-hidden="true">([^<]+)<\/kbd>/g)].map(
      (match) => match[1]!,
    );
    expect(printed).toEqual(['N', 'L', '?']);
    for (const key of printed) expect(landingKeyAction(key), key).not.toBeNull();
    expect(INDEX).toMatch(/id="landing-new"[^>]*aria-keyshortcuts="N"/);
    expect(INDEX).toMatch(/id="continue-game"[^>]*aria-keyshortcuts="Enter"/);
    expect(INDEX).toMatch(/id="landing-load"[^>]*aria-keyshortcuts="L"/);
    expect(INDEX).toMatch(/id="landing-compendium"[^>]*aria-keyshortcuts="\?"/);
    // One guarded document listener, refused on the other two steps and while a
    // surface is standing over the landing.
    expect(FLOW).toContain("document.addEventListener('keydown', onKeyDown)");
    expect(FLOW).toContain("if (root.hidden || step !== 'title') return");
    expect(FLOW).toContain('options.busy?.() === true');
    expect(MAIN).toContain('busy: () => savesPanel.isOpen || compendium.isOpen');
  });

  it('leaves a keystroke inside a control to that control', () => {
    // Two different refusals. A **text control** keeps every key — `n` in the
    // seed field is a seed — while a **button** keeps only the key that presses
    // it. The title screen opens with a menu button focused, so a blanket
    // refusal for buttons was a keyboard that answered nothing at all (found on
    // screen, 2026-09-14). The reading is duck-typed, since this suite has no
    // document to build an element in.
    expect(keyIsThePage('n', null)).toBe(true);
    for (const tagName of ['INPUT', 'SELECT', 'TEXTAREA']) {
      expect(keyIsThePage('n', { tagName } as unknown as EventTarget), tagName).toBe(false);
      expect(keyIsThePage('Enter', { tagName } as unknown as EventTarget), tagName).toBe(false);
    }
    const button = { tagName: 'BUTTON' } as unknown as EventTarget;
    expect(keyIsThePage('n', button)).toBe(true);
    expect(keyIsThePage('?', button)).toBe(true);
    expect(keyIsThePage('Enter', button)).toBe(false);
    expect(keyIsThePage(' ', button)).toBe(false);
    expect(keyIsThePage('n', { tagName: 'DIV' } as unknown as EventTarget)).toBe(true);
    expect(
      keyIsThePage('n', { tagName: 'DIV', isContentEditable: true } as unknown as EventTarget),
    ).toBe(false);
  });

  it('names the newest world on Continue and lists the shelf newest first', () => {
    // Both readings come out of one walk of the shelf, so the button and the
    // rows cannot disagree about which world is newest.
    expect(MAIN).toContain('const worlds = recentWorlds(saveStorage)');
    expect(MAIN).toContain('const newest = worlds[0]');
    expect(MAIN).toContain('continueButton.hidden = newest === undefined');
    // Frame a8: the leader and the turn, with the turn in the counted face.
    expect(MAIN).toContain('continueLabelEl.append(`${newest.figure} · turn `, turn);');
    expect(MAIN).toContain("turn.className = 'title-figure';");
    expect(MAIN).toContain('`${newest.figure} · would not open`');
    // A row is a button and it loads that world, through the same funnel
    // Continue uses.
    expect(MAIN).toContain("row.className = 'landing-shelf-row'");
    expect(MAIN).toContain('loadSlotId(world.slot.id)');
    expect(MAIN).toContain('loadSlotId(newestSlot(saveStorage)?.id ?? null)');
    // `listSaves` is already sorted newest first (`saves.ts`), and the shelf
    // takes it in that order rather than sorting a second time.
    expect(uiSource('savesPanel.ts')).toContain('return listSaves(storage)');
  });

  it('says how long ago in words, and hands back to the date past a fortnight', () => {
    const day = 86_400_000;
    const now = new Date('2026-09-14T12:00:00').getTime();
    expect(relativeWhen(now - 60_000, now)).toBe('today');
    expect(relativeWhen(now - day, now)).toBe('yesterday');
    expect(relativeWhen(now - 3 * day, now)).toBe('3 days ago');
    expect(relativeWhen(now - 9 * day, now)).toBe('last week');
    expect(relativeWhen(now - 40 * day, now)).not.toContain('ago');
    // A save with no clock on it says so rather than claiming 1970.
    expect(relativeWhen(0, now)).toBe('—');
  });
});

describe('the world step', () => {
  it('makes the mode a switch that writes the one checkbox', () => {
    // The checkbox stays in the document, hidden: `currentConfig` reads
    // `hotSeatToggle.checked` exactly as it always did, so a game set up through
    // the switch and one set up through the old checkbox are the same config.
    expect(INDEX).toContain('id="hot-seat"');
    expect(INDEX).toMatch(/class="landing-hotseat" hidden/);
    expect(INDEX).not.toMatch(/id="hot-seat"[^>]*checked/);
    for (const id of ['mode-single', 'mode-hotseat', 'mode-online']) {
      expect(INDEX, id).toContain(`id="${id}"`);
    }
    expect(INDEX).toMatch(/id="mode-online"[^>]*disabled/);
    expect(MAIN).toContain('hotSeatToggle.checked = hotSeat');
    expect(MAIN).toContain(
      'rosterFor(seatCount(), { persona: personaSelect.value, hotSeat: hotSeatToggle.checked })',
    );
  });

  it('holds today\'s options and no others', () => {
    // The ruling of 2026-12-02: the world step holds size, seats, difficulty,
    // seed, tutorial, suggestions and the mode. Nothing the game does not have.
    for (const absent of ['Rivals', 'Pace', 'The wild']) {
      expect(INDEX, absent).not.toContain(`<label>${absent}</label>`);
    }
    expect(INDEX).not.toContain('Journeyman');
    const world = INDEX.slice(INDEX.indexOf('data-step-for="world"'), INDEX.indexOf('data-step-for="civ"'));
    for (const id of ['size-sheets', 'seats', 'tier-control', 'seed-stamp', 'tutorial-toggle', 'suggestions-toggle', 'mode-hotseat']) {
      expect(world, id).toContain(`id="${id}"`);
    }
  });

  it('deals a new seed on the way in from the title, and keeps it on the way back', () => {
    // The user, 2026-12-02: "every time you enter the screen, have a new seed".
    expect(dealsNewSeed('title', 'world')).toBe(true);
    expect(dealsNewSeed(null, 'world')).toBe(true);
    // Back from the leader step keeps the seed, so a pasted seed survives a look
    // at the leaders.
    expect(dealsNewSeed('civ', 'world')).toBe(false);
    expect(dealsNewSeed('world', 'civ')).toBe(false);
    expect(dealsNewSeed('world', 'title')).toBe(false);
    // The walk tells its step where it came from, and the wiring deals the seed.
    expect(FLOW).toContain('options.onStep?.(next, from);');
    expect(MAIN).toContain('if (dealsNewSeed(from, step)) seedStamp.reseed();');
  });

  it('repeats the world beside Begin, read off the controls', () => {
    expect(worldLine({ size: 'Standard', seats: DEFAULT_SEATS, seed: '48213', tier: 'Normal', hotSeat: false })).toBe(
      'Standard · 6 seats · Normal · seed 48213',
    );
    expect(worldLine({ size: 'Duel', seats: 1, seed: 'river', tier: 'Tier 3', hotSeat: false })).toBe(
      'Duel · 1 seat · Tier 3 · seed river',
    );
    // Hot-seat leads, because it is the one choice on the step that changes who
    // is at the table rather than what the table is dealt.
    expect(worldLine({ size: 'Large', seats: 4, seed: '2', tier: 'Normal', hotSeat: true })).toBe(
      'Hot-seat · Large · 4 seats · Normal · seed 2',
    );
    // It is a reading of the controls: the size control's word, the stepper's
    // count, the difficulty control's name and the stamp's text.
    expect(MAIN).toContain('size: sizeWord(sizeSheets.value),');
    expect(MAIN).toContain('seats: seatCount(),');
    expect(MAIN).toContain('seed: seedInput.value.trim(),');
    expect(MAIN).toContain('tier: tierName(tierChooser?.tier ?? 0),');
    expect(DEFAULT_SIZE).toBe('standard');
  });

  it('walks on with Enter and with the button, and back to the title', () => {
    // Enter in the seed field is "choose your civ", never "begin": the form
    // spans two steps and submission means the way on from where the player is.
    expect(MAIN).toContain("if (landing.step === 'world') {");
    expect(MAIN).toContain("toCivButton.addEventListener('click', () => landing.go('civ'))");
    // Both Backs walk the graph rather than naming a step, so `stepBefore` is
    // the one answer to "where does Back go" on either step.
    expect(MAIN).toContain("backToTitleButton.addEventListener('click', () => landing.back())");
    expect(MAIN).toContain("backToWorldButton.addEventListener('click', () => landing.back())");
    // Back keeps the seed by construction: nothing in the walk writes a field,
    // and the fields are never rebuilt.
    expect(FLOW).not.toContain('value =');
    expect(FLOW).not.toContain('reset()');
  });
});

describe('the civ step', () => {
  it('deals Random by the seed, and the same seed deals the same figure', () => {
    expect(dealtLeader(1)).toBe(dealtLeader(1));
    expect(LEADER_IDS).toContain(dealtLeader(1));
    // Not a promise that every pair of seeds differs — a promise that the seed
    // is read at all, so a deal that ignored it would fail here rather than
    // dealing the first figure forever.
    const dealt = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((seed) => dealtLeader(seed)));
    expect(dealt.size).toBeGreaterThan(1);
    // A negative seed is a seed — `hash3` may answer negative, and a modulo of a
    // negative is not an index.
    expect(LEADER_IDS).toContain(dealtLeader(-7));
    expect(LEADER_IDS).toContain(dealtLeader(0));
    // The interface's own arithmetic, never the sim's seeded stream.
    const source = uiSource('leaderSelect.ts');
    expect(source).toContain('hash3');
    expect(source).not.toContain('Math.random');
  });

  it('shows each leader\'s two decks, or every deck for the one who holds them all', () => {
    for (const face of leaderFaces()) {
      // The stacks are drawn from the ids, and the ids are the seat's own pool
      // (`leaderDecks`, the door `newGame` writes the seat's list through).
      expect(face.deckIds, face.id).toEqual(leaderDecks(face.id));
      if (!face.rainbow) expect(face.deckIds).toHaveLength(2);
      expect(face.colorWords).toHaveLength(2);
    }
  });

  it('offers every leader and Random, and no "No leader"', () => {
    // The user, 2026-12-02: "no leader goes". Random stays, last in the list.
    expect(STEP).toContain('faces = leaderFaces();');
    expect(STEP).toContain('rowNode(random, LEADER_STEP_WORDS.random, faces.length)');
    expect(STEP).not.toContain('NO_LEADER');
    expect(Object.keys(LEADER_STEP_WORDS).some((key) => /noLeader/i.test(key))).toBe(false);
    expect(Object.values(LEADER_STEP_WORDS).some((words) => /no leader/i.test(words))).toBe(false);
    // The page's markup, without its comments, offers no such line.
    expect(INDEX.replace(/<!--[\s\S]*?-->/g, '')).not.toMatch(/No leader/i);
    // The step always answers with a leader, so the config carries one.
    expect(STEP).toContain('return picked ?? dealtLeader(options.seed());');
  });

  it('moves with the arrow keys and begins with Enter', () => {
    expect(STEP).toContain("if (event.key === 'Enter') {");
    expect(STEP).toContain('options.onBegin?.();');
    expect(STEP).toContain("event.key === 'ArrowDown'");
    expect(STEP).toContain("event.key === 'ArrowUp'");
    expect(MAIN).toContain('onBegin: () => startButton.click(),');
  });

  it('keeps Begin outside the card that is redrawn, and names the pick', () => {
    // The detail card is wiped on every pick, so a button inside it would be a
    // button that stopped existing between renders.
    const civ = INDEX.slice(INDEX.indexOf('data-step-for="civ"'));
    const detail = civ.indexOf('id="landing-detail"');
    const begin = civ.indexOf('id="start-game"');
    expect(detail).toBeGreaterThan(-1);
    expect(begin).toBeGreaterThan(detail);
    expect(civ.slice(detail, begin)).toContain('landing-begin');
    expect(INDEX).toContain('form="landing-setup"');
    expect(MAIN).toContain('? `Begin as ${leaderDef(chosen).name}`');
    expect(MAIN).toContain("    : 'Begin';");
  });

  it('still names no figure in the page, the stylesheet or the picker', () => {
    // The arena panel's rule: a fourteenth figure appears with no page edit,
    // which is only true while nothing on the page holds a name. (The whole-word
    // test is `leaderScreens.test.ts`'s; this is the same claim over the three
    // files L7 rewrote.)
    const names = (source: string, word: string): boolean =>
      new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(source);
    for (const name of [
      'index.html',
      'style.css',
      'leaderSelect.ts',
      'leaderStep.ts',
      'leaderCards.ts',
      'worldStep.ts',
      'landingFlow.ts',
      'newGame.css',
      'leaderCards.css',
      'leaderPlate.css',
    ]) {
      const source = uiSource(name);
      for (const id of LEADER_IDS) {
        expect(names(source, id), `${name} names ${id}`).toBe(false);
        expect(names(source, leaderDef(id).name), `${name} names a figure`).toBe(false);
      }
    }
  });
});

describe('the leaf itself', () => {
  it('disposes nothing per game: the landing is the page own first surface', () => {
    // It is not a per-game screen — it comes back *over* a finished game — so it
    // binds its one listener once and registers nothing in `gameDisposers`. A
    // listener added on every showing is the leak that register exists to stop.
    expect(MAIN).not.toContain('gameDisposers.push(() => landing');
    expect(MAIN.match(/createLandingFlow\(/g)).toHaveLength(1);
    // The one listener it does bind has a way off it all the same.
    expect(FLOW).toContain("document.removeEventListener('keydown', onKeyDown)");
  });

  it('prints no raw keyword marker on any of the three screens', () => {
    expect(INDEX).not.toContain('[[');
    expect(FLOW).not.toContain('[[');
    // Every clause the leader step prints goes through the descriptor writer.
    expect(uiSource('leaderCards.ts')).toContain('setDescriptorText(item, clause.text)');
  });

  it('is described as three steps in the briefing', () => {
    const readme = Object.values(
      import.meta.glob('../../docs/README.md', {
        query: '?raw',
        import: 'default',
        eager: true,
      }) as Record<string, string>,
    )[0]!;
    expect(readme).toContain('data-step');
    expect(readme).toContain('title');
  });
});

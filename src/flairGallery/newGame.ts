/**
 * **The new game screens and the leader plate**, in stalls (W1, R3, D and L2 of
 * the new game mock-ups; `docs/flags.md`, "New game and the leader sheet: the
 * second pass is approved", 2026-12-02).
 *
 * Every stall uses the game's own builders and classes, so what is here is what
 * the screens draw:
 * - the world step's picture window, with the engraved stand-in
 *   (`worldWindowNode`);
 * - the map sizes as sheets to scale, the seat pennants and the seed stamp
 *   (`createSizeSheets`, `drawPennants`, `createSeedStamp`);
 * - the difficulty control with today's tiers and with a sheet of twenty
 *   (`createTierChooser`; the twenty are placeholders, as in the mock-up);
 * - a leader's parts: the arch, the pennant, the deck stacks, an ability with
 *   its "This turn" line and a unique with its state (`leaderCards.ts`);
 * - Random's dashed pennant.
 */

import '../ui/newGame.css';

import { type DifficultySheet, createTierChooser } from '../ui/difficultyTier';
import {
  PLATE_CLAUSE_BUDGET,
  STEP_CLAUSE_BUDGET,
  abilityNode,
  deckRowNode,
  leaderArchNode,
  leaderPennantNode,
  leaderUniqueCard,
  uniqueNode,
} from '../ui/leaderCards';
import { leaderFaces } from '../ui/leaderSelect';
import { createSeedStamp, createSizeSheets, drawPennants, worldWindowNode } from '../ui/worldStep';
import { block, controls, element, select, slider } from './sheet';

/** A piece of the dark ground the two setup steps stand on. */
function darkGround(): HTMLElement {
  const ground = element('div', 'ng-screen');
  ground.style.display = 'block';
  ground.style.height = 'auto';
  ground.style.minHeight = '0';
  ground.style.background = 'radial-gradient(130% 110% at 50% 0, #2b2631, #1e1b22 55%, #161318)';
  return ground;
}

/** A storage that forgets, so the gallery never writes the game's remembered tier. */
function memory(): { getItem(key: string): string | null; setItem(key: string, value: string): void } {
  const held = new Map<string, string>();
  return { getItem: (key) => held.get(key) ?? null, setItem: (key, value) => void held.set(key, value) };
}

/** Twenty placeholder tiers, as the mock-up drew them. No rule is invented. */
function placeholderTiers(count: number): DifficultySheet {
  const sheet: Record<string, { tier: number; text: string; short: string }> = {};
  for (let tier = 1; tier <= count; tier++) {
    sheet[`placeholder${tier}`] = { tier, text: `Tier ${tier} rule`, short: `Tier ${tier} rule` };
  }
  return sheet;
}

function drawWorldWindow(into: HTMLElement): void {
  const stall = block(
    into,
    'The world step’s picture window: worldWindowNode in worldStep.ts',
    'A rounded rectangle at 3:4, not the leader’s arch. Until public/art/splash/world/world.jpg exists it shows the engraved stand-in: a globe on its stand and a pair of dividers on a table.',
  );
  const knobs = controls(stall);
  const ground = darkGround();
  const frame = element('div');
  frame.style.width = '300px';
  frame.style.aspectRatio = '3 / 4';
  frame.append(worldWindowNode());
  ground.append(frame);
  stall.append(ground);
  slider(knobs, 'window width', { min: 180, max: 520, step: 4, value: 300 }, (v) => `${v}px`, (v) => {
    frame.style.width = `${v}px`;
  });
}

function drawWorldControls(into: HTMLElement): void {
  const stall = block(
    into,
    'The map sizes, the seats and the seed: worldStep.ts',
    'The sizes are sheets drawn to scale from data/mapgen.json. A pennant for every seat the table can hold: yours in gilt, a rival’s light, an empty seat faint. The seed is a stamp; Paste a seed turns it into a field.',
  );
  const knobs = controls(stall);
  const ground = darkGround();
  const sizes = element('div', 'ng-sizes');
  createSizeSheets({ container: sizes, value: 'standard' });
  const pennants = element('span', 'ng-pennants');
  const seed = element('div', 'ng-row ng-seed');
  const stamp = element('span', 'ng-stamp');
  const input = element('input', 'ng-seed-field');
  input.value = '48213';
  const reseed = element('button', 'ng-btn is-small', 'New seed');
  const copy = element('button', 'ng-btn is-small', 'Copy');
  const paste = element('button', 'ng-btn is-small', 'Paste a seed');
  for (const one of [reseed, copy, paste]) one.type = 'button';
  const problem = element('p', 'ng-problem');
  seed.append(stamp, input, reseed, copy, paste);
  createSeedStamp({ input, stamp, newSeedButton: reseed, copyButton: copy, pasteButton: paste, problem });
  const seats = element('div', 'ng-row');
  seats.style.margin = '18px 0';
  seats.append(pennants);
  ground.append(sizes, seats, seed, problem);
  stall.append(ground);
  slider(knobs, 'seats', { min: 1, max: 12, step: 1, value: 6 }, (v) => String(v), (v) => drawPennants(pennants, v, 12));
}

function drawTierControl(into: HTMLElement): void {
  const stall = block(
    into,
    'The difficulty control: createTierChooser in difficultyTier.ts',
    'Two arrows, the tier’s name, a track with one mark for each tier, what the tier adds and the tiers below it. With today’s five tiers, and with twenty placeholder tiers to show the control holds them.',
  );
  const knobs = controls(stall);
  const ground = darkGround();
  const today = element('div');
  const twenty = element('div');
  twenty.style.marginTop = '28px';
  ground.append(today, twenty);
  stall.append(ground);
  createTierChooser({ root: today, storage: memory() }).set(3);
  let built = 20;
  const drawTwenty = (count: number): void => {
    built = count;
    createTierChooser({ root: twenty, storage: memory(), sheet: placeholderTiers(built) }).set(Math.min(12, built));
  };
  slider(knobs, 'placeholder tiers', { min: 5, max: 30, step: 1, value: built }, (v) => String(v), drawTwenty);
}

function drawLeaderParts(into: HTMLElement): void {
  const stall = block(
    into,
    'A leader’s parts: leaderCards.ts',
    'The arch and the pennant, the stacks of the two decks, an ability with its “This turn” line and a unique with its state, as the leader step draws them on the dark ground and the leader plate draws them on paper. Random’s dashed pennant stands in until it has a banner of its own.',
  );
  const knobs = controls(stall);
  const ground = darkGround();
  const row = element('div');
  row.style.display = 'flex';
  row.style.flexWrap = 'wrap';
  row.style.gap = '28px';
  row.style.alignItems = 'flex-start';
  ground.append(row);
  stall.append(ground);
  const faces = leaderFaces();
  let at = 0;
  const draw = (): void => {
    const face = faces[at]!;
    row.replaceChildren();
    const frame = element('div', 'ng-frame');
    frame.style.height = 'auto';
    frame.style.width = '220px';
    frame.style.maxWidth = 'none';
    frame.append(leaderArchNode(face, { color: face.colors.primary, secondary: face.colors.secondary }));
    const pennant = leaderPennantNode(face.colors, face.id);
    pennant.classList.add('ng-frame-pennant');
    frame.append(pennant);
    const facts = element('div', 'ng-facts lc-dark');
    facts.style.overflow = 'visible';
    facts.style.maxWidth = '460px';
    facts.append(deckRowNode(face), abilityNode(face.abilities[0]!));
    facts.append(uniqueNode(leaderUniqueCard(face.uniques[0]!, STEP_CLAUSE_BUDGET), { opensInEyebrow: true, moreLink: true }));
    const paper = element('div', 'lc-paper');
    paper.style.cssText = 'max-width:420px;padding:15px 20px;border-radius:4px;background:#f8f1dc;display:grid;gap:14px';
    paper.append(
      abilityNode(face.abilities[1]!, [{ key: 'gold', value: 9 }]),
      uniqueNode(leaderUniqueCard(face.uniques[1]!, PLATE_CLAUSE_BUDGET), {
        nameLinked: true,
        state: { open: false, text: `Opens ${face.uniques[1]!.opens}` },
      }),
    );
    const random = element('span', 'ng-random-mark', '?');
    random.style.width = '44px';
    random.style.height = '54px';
    row.append(frame, facts, paper, random);
  };
  select(
    knobs,
    'leader',
    faces.map((face, index) => [String(index), face.name] as const),
    '0',
    (value) => {
      at = Number(value);
      draw();
    },
  );
  draw();
}

export function drawNewGameParts(into: HTMLElement): void {
  drawWorldWindow(into);
  drawWorldControls(into);
  drawTierControl(into);
  drawLeaderParts(into);
}

/**
 * **The forms of the In play screen** (stage 3 of the Council and In play
 * board, `docs/plans/mockups/scholars-study/council-and-in-play/`, the forms
 * of frames I1 to I5): a wonder's plate, a belief's tablet, a legacy's medal,
 * a temporary effect's tag, a charter's deed, the tucked edge every other
 * piece is drawn as, and the "more" edge a deep stack ends in. The screen
 * (`inPlayScreen.ts`) and the Flair Cabinet (`src/flairGallery/inPlayForms.ts`)
 * both draw from here, so the cabinet shows the forms the game draws.
 *
 * **Every edge has one width and one layout** (the user: "each card the same
 * size"): a seal, the name, and at its foot the small line and the yield
 * preview. A piece that is a rule shows its name and no figure, as on the
 * Council screen.
 *
 * **The yield preview** (the user's choice of 2026-11-26, kept when the
 * screen went back to its stacks on 2026-11-29): a piece at rest shows one
 * headline figure on its pay plate, and a thin stripe on the plate's foot edge
 * for each other voice it pays (`inPlayPlateNode`, read by `plateFace` in
 * `yieldPreview.ts`). The full forms, with the piece's own sentences, show
 * every figure: the tray and the hover draw them (`text: true`). The figures
 * of a full form wrap between whole figures, a figure and its mark never
 * part, and a form with more figures grows taller (the user's comments on
 * stage 3, 2026-11-18).
 *
 * **A wonder's picture window has one source** (`wonderPicture`, drawn by
 * `wonderWindowNode`). A wonder with a painting shows it (the user: "the
 * wonders should eventually have splash art"; the first paintings landed
 * 2026-11-19, listed in `wonderPaintings.ts`). A wonder without one draws the
 * engraved stand-in: the temple mark over a line of hills.
 */

import { type InPlayMarkId, inPlayMarkDataUri } from '../art/inPlayMarks';
import type { BuildingId } from '../sim/buildingData';
import { describeBuildingRow, describeCard } from '../sim/statecraft';
import { beliefWindowNode } from './beliefPictures';
import { charterSealNode } from './charterTech';
import { type CouncilVoice } from './councilTotals';
import { element } from './dom';
import type { InPlayEntry, InPlayForm } from './inPlayPieces';
import { IN_PLAY_WORDS, VOICE_WORDS } from './inPlayPieces';
import { meterMarkNode, renownMarkNode } from './meterMark';
import { turnsLeftNode, turnsLeftWords } from './turnsLeft';
import { setDescriptorText } from './keywords';
import { type PlateFigure, orderFaceModel, plateFigureNode } from './orderFace';
import { suitMarkDataUri } from './suitFace';
import { wonderPaintingUrl } from './wonderPaintings';
import { yieldMarkNode } from './yieldMark';
import { type PlateFace, exactFigure, paysOf, plateFace, shortFigure } from './yieldPreview';

/** What a wonder's picture window shows: its painting, or the engraved stand-in. */
export type WonderPicture = { kind: 'engraved'; mark: InPlayMarkId } | { kind: 'painted'; url: string };

/**
 * **The one source of a wonder's picture.** A wonder with a painting
 * (`wonderPaintings.ts`) answers its address; any other draws the engraved
 * stand-in. A painting is 16:9 (`docs/splash-art.md`, row 3).
 */
export function wonderPicture(id: BuildingId): WonderPicture {
  const url = wonderPaintingUrl(id);
  return url === null ? { kind: 'engraved', mark: 'wonder' } : { kind: 'painted', url };
}

/**
 * **A wonder's picture window**: the one place a window is filled. A painted
 * picture covers the window from its centre (`background-size: cover`,
 * `background-position: center`, in `inPlayScreen.css`); the engraved
 * stand-in is the line of hills and the temple front over hatched paper.
 *
 * Two windows show the same picture. The wonder plate's (`wonderPlate.ts`) is
 * exactly 16:9, the painting's own shape. The In play piece's is 2:1
 * (`.ip-window`; the user, 2026-11-18), so it shows the middle band of the
 * painting: its whole width, and the middle 89% of its height.
 */
export function wonderWindowNode(id: BuildingId, className = 'ip-window'): HTMLElement {
  const window = element('div', className);
  const picture = wonderPicture(id);
  if (picture.kind === 'painted') {
    window.dataset.picture = 'painted';
    window.style.backgroundImage = `url("${picture.url}")`;
  } else {
    window.dataset.picture = 'engraved';
    window.append(inPlayMarkNode(inPlayMarkDataUri('hills'), 'ip-mark ip-hills'), inPlayMarkNode(inPlayMarkDataUri(picture.mark), 'ip-mark ip-device'));
  }
  return window;
}

/** The ink a form's seal and border wear, as a CSS class word. */
const FORM_INK: Readonly<Record<InPlayForm, string>> = {
  government: 'gilt',
  doctrine: 'gilt',
  order: 'order',
  chair: 'chair',
  wonder: 'wonder',
  belief: 'belief',
  holyCity: 'belief',
  legacy: 'legacy',
  bead: 'bead',
  commission: 'legacy',
  open: 'commission',
  charter: 'charter',
  timed: 'timed',
  ability: 'leader',
};

/** The mark in a form's seal. An Order wears its deck's suit, a charter the charter's seal; the rest their own mark. */
const FORM_MARK: Readonly<Record<Exclude<InPlayForm, 'order' | 'government' | 'doctrine' | 'ability' | 'charter'>, InPlayMarkId>> = {
  chair: 'chair',
  wonder: 'wonder',
  belief: 'belief',
  holyCity: 'holyCity',
  legacy: 'legacy',
  bead: 'bead',
  commission: 'commission',
  open: 'commission',
  timed: 'timed',
};

/** A mark drawn through a CSS mask, so it takes the ink of its piece. */
export function inPlayMarkNode(uri: string, className = 'ip-mark'): HTMLElement {
  const mark = element('span', className);
  mark.setAttribute('aria-hidden', 'true');
  mark.style.setProperty('--ip-mark', `url("${uri}")`);
  return mark;
}

/** The seal of an edge: the piece's mark in a ring. */
function sealNode(entry: InPlayEntry): HTMLElement {
  const seal = element('span', 'ip-seal');
  if (entry.form === 'charter') {
    seal.append(charterSealNode());
    return seal;
  }
  let uri: string;
  if (entry.form === 'order') {
    const model = entry.card === null ? null : orderFaceModel(entry.card as Parameters<typeof orderFaceModel>[0], { where: 'played' });
    uri = suitMarkDataUri(model?.suits[0] ?? 'seal');
    if (model !== null) seal.dataset.ink = model.ink;
  } else if (entry.form === 'government' || entry.form === 'doctrine' || entry.form === 'ability') {
    uri = suitMarkDataUri(entry.form === 'ability' ? 'seal' : 'crowns');
  } else {
    uri = inPlayMarkDataUri(FORM_MARK[entry.form]);
  }
  seal.append(inPlayMarkNode(uri));
  return seal;
}

/** Every figure of a plate, for a full form; a faint mark while the figure is being read. */
function figuresNode(plate: readonly PlateFigure[] | undefined, className = 'ip-fig'): HTMLElement {
  const node = element('span', className);
  if (plate === undefined) {
    node.dataset.reading = 'true';
    return node;
  }
  for (const figure of plate) node.append(plateFigureNode(figure));
  return node;
}

// --- the yield preview ---------------------------------------------------------

/** The preview's own words. Plain, and no number inside a sentence. */
export const PREVIEW_WORDS = {
  eachTurn: (figure: string, voice: string) => `${figure} ${voice} each turn`,
  alsoPays: (voices: string) => `It also pays ${voices}`,
} as const;

/** One figure on a plate: the number in tabular mono and the voice's mark, in the voice's ink. */
export function inPlayFigureNode(voice: CouncilVoice, amount: number, exact = false, className = 'ip-yf'): HTMLElement {
  const node = element('span', className);
  node.dataset.voice = voice;
  if (amount < 0) node.dataset.sign = 'minus';
  node.title = PREVIEW_WORDS.eachTurn(exactFigure(amount), VOICE_WORDS[voice]);
  node.append(element('b', undefined, exact ? exactFigure(amount) : shortFigure(amount)));
  node.append(
    voice === 'renown' ? renownMarkNode() : voice === 'happiness' || voice === 'authority' ? meterMarkNode(voice) : yieldMarkNode(voice),
  );
  return node;
}

/** The thin stripes on a plate's foot edge: one for each other voice, in the fixed order. */
export function inPlayStripesNode(voices: readonly CouncilVoice[]): HTMLElement {
  const stripes = element('span', 'ip-stripes');
  stripes.setAttribute('aria-hidden', 'true');
  for (const voice of voices) {
    const stripe = element('i');
    stripe.dataset.voice = voice;
    stripes.append(stripe);
  }
  return stripes;
}

/**
 * **The pay plate**: a heavy rule, one figure, and a thin stripe on the foot
 * edge for each other voice the object pays, in the fixed order. With nothing
 * to show, the plate holds the idle words, or a faint rule while the figure is
 * being read. A charter's figure is in no sum: a dotted rule and an italic
 * figure. `inline` is the plate at the foot of an In play piece, where the
 * piece's own foot draws the rule and the plate sits at the line's end.
 */
export function inPlayPlateNode(
  face: PlateFace,
  options: { idle?: string; inNoSum?: boolean; reading?: boolean; inline?: boolean } = {},
): HTMLElement {
  const plate = element('span', 'ip-plate');
  if (options.inline === true) plate.classList.add('is-inline');
  if (options.inNoSum === true) plate.classList.add('is-ref');
  if (face.voice !== null) plate.append(inPlayFigureNode(face.voice, face.amount));
  else {
    plate.classList.add('is-idle');
    if (options.reading === true) plate.dataset.reading = 'true';
    else if (options.idle !== undefined && face.others.length === 0) plate.append(element('span', 'ip-idle', options.idle));
  }
  if (face.others.length > 0) plate.append(inPlayStripesNode(face.others));
  return plate;
}

/** **The yield preview of a piece at rest**: its headline figure and the stripes, from its plate. */
export function inPlayPreviewNode(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined): HTMLElement {
  return inPlayPlateNode(plateFace(paysOf(plate)), { inline: true, reading: plate === undefined, inNoSum: entry.form === 'charter' });
}

/** What the preview says to a reader who cannot see it: the headline in words, and the other voices. Empty for a rule. */
export function previewWords(plate: readonly PlateFigure[] | undefined): string {
  const face = plateFace(paysOf(plate));
  const words: string[] = [];
  if (face.voice !== null) words.push(PREVIEW_WORDS.eachTurn(exactFigure(face.amount), VOICE_WORDS[face.voice]));
  if (face.others.length > 0) words.push(PREVIEW_WORDS.alsoPays(face.others.map((voice) => VOICE_WORDS[voice]).join(', ')));
  return words.join('. ');
}

// --- an open commission's goal ---------------------------------------------------

/** An open commission's goal, read by the screen: the measure in words, "have / need", and how far it has come. */
export interface InPlayGoal {
  words: string;
  count: string;
  /** From 0 to 1. */
  share: number;
}

/** An open commission's count, "have / need", in tabular mono, where a figure would be. */
function goalCountNode(goal: InPlayGoal | undefined): HTMLElement {
  return element('span', 'ip-have', goal?.count ?? '');
}

/** A thin bar of how far an open commission has come. */
function progressNode(share: number): HTMLElement {
  const bar = element('span', 'ip-progress');
  bar.setAttribute('aria-hidden', 'true');
  const fill = element('i');
  fill.style.width = `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`;
  bar.append(fill);
  return bar;
}

// --- the edges ------------------------------------------------------------------

/**
 * The small line a piece with a duration carries: "6 turns left", the number
 * in the tabular figures (the user, 2026-11-22). The turn it ends on is the
 * tooltip. Derived from the absolute turn each time the screen is built.
 */
function endsNode(entry: InPlayEntry): HTMLElement {
  const node = turnsLeftNode(entry.turnsLeft ?? 0, 'ip-ends');
  if (entry.endsTurn !== undefined) node.title = `${turnsLeftWords(entry.turnsLeft ?? 0)}: ${IN_PLAY_WORDS.endsTurn} ${entry.endsTurn}`;
  return node;
}

/** Options every form takes: the arrival's glow, whether it is the top of its stack, and an open commission's goal. */
export interface FormOptions {
  /** Arrived since the seat last looked: on top, with the glow (frame A3). */
  fresh?: boolean;
  /** The first edge of a stack with no top form: it has its own top border. */
  first?: boolean;
  /** An open commission's goal, which the screen reads (`commissionSlip`). */
  goal?: InPlayGoal;
}

/** Marks a form with its key, its ink and its arrival. */
function dress(node: HTMLElement, entry: InPlayEntry, options: FormOptions): HTMLElement {
  node.dataset.key = entry.key;
  node.dataset.ink = FORM_INK[entry.form];
  node.dataset.form = entry.form;
  if (options.fresh === true) node.classList.add('is-fresh');
  return node;
}

/**
 * **The tucked edge** (frame I3): 206 by 46 px, a seal, the name, and at the
 * foot the small line and the yield preview. A council edge counts its chair;
 * a temporary edge carries the turns it has left; an open commission's carries
 * its measure and "have / need".
 */
export function edgeNode(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined, options: FormOptions = {}): HTMLElement {
  const edge = dress(element('div', 'ip-edge'), entry, options);
  if (options.first === true) edge.classList.add('is-first');
  edge.append(sealNode(entry));
  const text = element('span', 'ip-edge-text');
  const name = element('b', 'ip-edge-name');
  if (entry.chair !== undefined) name.append(element('i', 'ip-chair', String(entry.chair + 1)));
  name.append(entry.name);
  text.append(name);
  // The foot: the small line at the left, and the preview at the right of the
  // same line. A chair has no plate.
  const foot = element('span', 'ip-edge-foot');
  if (entry.endsTurn !== undefined) foot.append(endsNode(entry));
  else if (entry.waiting !== undefined) foot.append(element('small', 'ip-edge-sub ip-waiting', entry.waiting));
  else if (entry.form === 'open') foot.append(element('small', 'ip-edge-sub', options.goal?.words ?? entry.sub ?? ''));
  else if (entry.sub !== null && entry.form !== 'order') foot.append(element('small', 'ip-edge-sub', entry.sub));
  if (entry.form === 'open') foot.append(goalCountNode(options.goal));
  else if (entry.form !== 'chair') foot.append(inPlayPreviewNode(entry, plate));
  text.append(foot);
  edge.append(text);
  return edge;
}

/** **The "more" edge** (frame I5): the same size, and how many pieces are under it. */
export function moreEdgeNode(count: number): HTMLElement {
  const edge = element('div', 'ip-edge ip-more');
  edge.append(element('span', 'ip-more-count', IN_PLAY_WORDS.more(count)));
  edge.append(element('span', 'ip-more-hint', IN_PLAY_WORDS.moreHint));
  return edge;
}

// --- the top forms --------------------------------------------------------------

/** The piece's own sentences, through the describers: a named thing is a keyword. */
export function pieceTextNode(entry: InPlayEntry, className = 'ip-text'): HTMLElement | null {
  let clauses: readonly { text: string }[] = [];
  if (entry.form === 'wonder' && entry.card !== null) clauses = describeBuildingRow(entry.card as BuildingId);
  else if (entry.form === 'holyCity') clauses = [{ text: HOLY_CITY_TEXT }];
  else if (entry.card !== null && entry.form !== 'chair') clauses = describeCard(entry.card);
  if (clauses.length === 0) return null;
  const node = element('div', className);
  for (const clause of clauses) {
    const line = element('p');
    setDescriptorText(line, clause.text, { linked: false });
    node.append(line);
  }
  return node;
}

/** What the founder's share is, in plain words: the holy city has no card row of its own. */
const HOLY_CITY_TEXT = 'Whoever holds the holy city is paid a share for the faith’s followers across the world.';

/** The figures at a form's foot: the preview at rest, every figure in the full form. */
function footFigures(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined, full: boolean): HTMLElement {
  return full ? figuresNode(plate, entry.form === 'charter' ? 'ip-fig is-ref' : 'ip-fig') : inPlayPreviewNode(entry, plate);
}

/** **A wonder's plate**: the picture window, the name, its town and its figure. */
export function wonderPlateNode(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined, options: FormOptions & { text?: boolean } = {}): HTMLElement {
  const form = dress(element('div', 'ip-wonder'), entry, options);
  form.append(wonderWindowNode((entry.card ?? '') as BuildingId));
  const body = element('div', 'ip-body');
  body.append(element('b', 'ip-name', entry.name));
  if (options.text === true) {
    const text = pieceTextNode(entry);
    if (text !== null) body.append(text);
  }
  const foot = element('div', 'ip-foot');
  foot.append(element('span', 'ip-sub', entry.sub ?? ''), footFigures(entry, plate, options.text === true));
  body.append(foot);
  form.append(body);
  return form;
}

/**
 * **A belief's tablet**: an arched tablet, the belief's arched window, the
 * name, its pantheon or faith and its figure. The window is the one the Faith
 * sheet's tablets and the belief offer draw (`beliefWindowNode`): the vignette
 * when the belief has one, and the drawn mark otherwise. The holy city's share
 * is not a belief, so its window holds the holy city's mark.
 */
export function beliefTabletNode(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined, options: FormOptions & { text?: boolean } = {}): HTMLElement {
  const form = dress(element('div', 'ip-belief'), entry, options);
  const holyCity = entry.form === 'holyCity';
  form.append(beliefWindowNode(holyCity ? null : entry.card, holyCity ? 'holyCity' : 'belief'), element('b', 'ip-name', entry.name));
  if (options.text === true) {
    const text = pieceTextNode(entry);
    if (text !== null) form.append(text);
  }
  const foot = element('div', 'ip-foot');
  foot.append(element('span', 'ip-sub', entry.sub ?? ''), footFigures(entry, plate, options.text === true));
  form.append(foot);
  return form;
}

/**
 * **A legacy's medal**: the medal, a ribbon with the name and its figure.
 * Beads and commissions wear it too. An open commission's ribbon carries its
 * measure, "have / need" and a thin bar of how far it has come in place of a
 * figure.
 */
export function legacyMedalNode(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined, options: FormOptions & { text?: boolean } = {}): HTMLElement {
  const form = dress(element('div', 'ip-legacy'), entry, options);
  const medal = element('span', 'ip-medal');
  const mark: InPlayMarkId = entry.form === 'bead' ? 'bead' : entry.form === 'commission' || entry.form === 'open' ? 'commission' : 'legacy';
  medal.append(inPlayMarkNode(inPlayMarkDataUri(mark)));
  const ribbon = element('div', 'ip-ribbon');
  ribbon.append(element('b', 'ip-name', entry.name));
  if (entry.form === 'open') ribbon.append(element('small', 'ip-sub', options.goal?.words ?? entry.sub ?? ''));
  else if (entry.form !== 'legacy' && entry.sub !== null) ribbon.append(element('small', 'ip-sub', entry.sub));
  if (options.text === true) {
    const text = pieceTextNode(entry);
    if (text !== null) ribbon.append(text);
  }
  if (entry.form === 'open') {
    const goal = element('span', 'ip-goal');
    goal.append(goalCountNode(options.goal), progressNode(options.goal?.share ?? 0));
    ribbon.append(goal);
  } else ribbon.append(footFigures(entry, plate, options.text === true));
  form.append(medal, ribbon);
  return form;
}

/** **A temporary effect's tag**: the turns it has left, the name, where it hangs and its figure. */
export function temporaryTagNode(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined, options: FormOptions & { text?: boolean } = {}): HTMLElement {
  const form = dress(element('div', 'ip-tag'), entry, options);
  const turn = turnsLeftNode(entry.turnsLeft ?? 0, 'ip-turn');
  form.append(turn, element('b', 'ip-name', entry.name));
  if (entry.sub !== null) form.append(element('small', 'ip-sub', entry.sub));
  if (options.text === true) {
    const text = pieceTextNode(entry);
    if (text !== null) form.append(text);
  }
  form.append(footFigures(entry, plate, options.text === true));
  return form;
}

/**
 * **A charter's deed**: the toothed top edge, the charter's seal, the name,
 * what it opens and its figure. The figure is what the charter's building or
 * technology pays now, and it is counted in another place, so it is in no
 * sum: a dotted rule and an italic figure, and the full form says so.
 */
export function charterDeedNode(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined, options: FormOptions & { text?: boolean } = {}): HTMLElement {
  const form = dress(element('div', 'ip-deed'), entry, options);
  const inner = element('div', 'ip-deed-in');
  const head = element('div', 'ip-deed-head');
  const stamp = element('span', 'ip-deed-stamp');
  stamp.append(charterSealNode());
  head.append(stamp, element('b', 'ip-name', entry.name));
  inner.append(head);
  if (options.text === true) {
    const text = pieceTextNode(entry);
    if (text !== null) inner.append(text);
  }
  const foot = element('div', 'ip-foot');
  foot.append(element('span', 'ip-sub', entry.sub ?? ''), footFigures(entry, plate, options.text === true));
  inner.append(foot);
  if (options.text === true && plate !== undefined && plate.length > 0) inner.append(element('p', 'ip-deed-note', IN_PLAY_WORDS.inNoSum));
  form.append(inner);
  return form;
}

/** The top form of a stack's piece, by its kind. A council piece has none: it is an edge. */
export function topFormNode(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined, options: FormOptions & { text?: boolean } = {}): HTMLElement {
  switch (entry.form) {
    case 'wonder':
      return wonderPlateNode(entry, plate, options);
    case 'belief':
    case 'holyCity':
      return beliefTabletNode(entry, plate, options);
    case 'legacy':
    case 'bead':
    case 'commission':
    case 'open':
      return legacyMedalNode(entry, plate, options);
    case 'charter':
      return charterDeedNode(entry, plate, options);
    case 'timed':
      return temporaryTagNode(entry, plate, options);
    case 'ability':
      return abilityCardNode(entry, plate, options);
    default:
      return edgeNode(entry, plate, { ...options, first: true });
  }
}

/** How long the arrival's flight to the door takes (frame A2), in milliseconds. */
export const ARRIVAL_FLIGHT_MS = 620;

/**
 * **The arrival's flight** (frame A2): the piece, in its own form, flies from
 * where it was presented to the In play door and shrinks into it; then
 * `landed` runs (the count and the dot). With less motion there is no flight,
 * and `landed` runs at once. Only animates: a flight cut short leaves the
 * page as it would be.
 */
export function flyToDoor(face: HTMLElement, from: DOMRect, door: HTMLElement | null, landed: () => void, motion: boolean): void {
  const to = door?.getBoundingClientRect() ?? null;
  if (!motion || to === null || to.width === 0) {
    landed();
    return;
  }
  face.classList.add('ip-flight');
  face.style.left = `${from.left + from.width / 2 - 103}px`;
  face.style.top = `${from.top + from.height / 2 - 60}px`;
  document.body.append(face);
  const box = face.getBoundingClientRect();
  const dx = to.left + to.width / 2 - (box.left + box.width / 2);
  const dy = to.top + to.height / 2 - (box.top + box.height / 2);
  const flight = face.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 40}px) scale(0.55)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.12)`, opacity: 0.2 },
    ],
    { duration: ARRIVAL_FLIGHT_MS, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' },
  );
  let done = false;
  const land = (): void => {
    if (done) return;
    done = true;
    face.remove();
    landed();
  };
  flight.addEventListener('finish', land);
  flight.addEventListener('cancel', land);
}

/** **A leader's ability**, shown on hover over the crest: the name, its text and every figure. */
export function abilityCardNode(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined, options: FormOptions = {}): HTMLElement {
  const form = dress(element('div', 'ip-ability-card'), entry, options);
  form.append(element('b', 'ip-name', entry.name));
  const text = pieceTextNode(entry);
  if (text !== null) form.append(text);
  form.append(figuresNode(plate));
  return form;
}

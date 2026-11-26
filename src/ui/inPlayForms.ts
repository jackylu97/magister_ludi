/**
 * **The forms of the In play screen.** The screen (`inPlayScreen.ts`) and the
 * Flair Cabinet (`src/flairGallery/inPlayForms.ts`) both draw from here, so
 * the cabinet shows the forms the game draws.
 *
 * Two families:
 *
 *   - **The cards on the board** (`inPlayCardNode`; the fourth pass, approved
 *     2026-11-26 in `docs/flags.md`). Each kind keeps its own frame: an Order's
 *     face in the frame of its rarity with its engraved device, a Doctrine's
 *     gilt card, the government's banner, a wonder's plate with its painting
 *     and its name band, an empire building's plate with the engraved mark, a
 *     belief's arched tablet, a legacy's portrait seal on its ribbon, a timed
 *     tag, a met commission's scroll with its seal, an open commission's scroll
 *     with its goal and progress, and a charter's deed with a toothed top
 *     edge. At the foot of every card is one **pay plate** in the same place
 *     and form: one figure, and a thin stripe for each other voice the object
 *     pays (`inPlayPlateNode`, from `plateFace` in `inPlayBoard.ts`).
 *   - **The full faces** (`topFormNode` and the scroll and deed faces), shown on
 *     hover or focus with the piece's own sentences and its whole list of
 *     figures, and flown to the door when a piece arrives (frame A2).
 *
 * **A wonder's picture window has one source** (`wonderPicture`, drawn by
 * `wonderWindowNode`). A wonder with a painting shows it (the user: "the
 * wonders should eventually have splash art"; the first paintings landed
 * 2026-11-19, listed in `wonderPaintings.ts`). A wonder without one, and every
 * empire building, draws the engraved stand-in: the temple mark over a line of
 * hills.
 */

import { type InPlayMarkId, inPlayMarkDataUri } from '../art/inPlayMarks';
import { type BuildingId, buildingDef } from '../sim/buildingData';
import { improvementDef } from '../sim/improvementData';
import { riteDef } from '../sim/religionData';
import { describeBuildingRow, describeCard } from '../sim/statecraft';
import { type GovernmentId, type OrderId, charterImprovements, orderDef } from '../sim/statecraftData';
import { techDef } from '../sim/techData';
import { unitDef } from '../sim/unitData';
import { beliefWindowNode } from './beliefPictures';
import { charterSealNode } from './charterTech';
import { COUNCIL_VOICES, type CouncilVoice } from './councilTotals';
import { element } from './dom';
import { governmentPicture } from './governmentBanner';
import { greatPersonPaintingUrl } from './greatPersonPaintings';
import {
  type InPlayLens,
  type InPlayObject,
  type Pays,
  type PlateFace,
  cardHeight,
  exactFigure,
  headlineVoice,
  paysLens,
  plateFace,
  shortFigure,
} from './inPlayBoard';
import type { InPlayEntry, InPlayForm } from './inPlayPieces';
import { IN_PLAY_WORDS, VOICE_WORDS } from './inPlayPieces';
import { meterMarkNode, renownMarkNode } from './meterMark';
import { turnsLeftNode } from './turnsLeft';
import { setDescriptorText } from './keywords';
import { GOVERNMENT_SUIT, type PlateFigure, deviceNode, orderFaceModel, plateFigureNode } from './orderFace';
import { wonderPaintingUrl } from './wonderPaintings';
import { yieldMarkNode } from './yieldMark';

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
  charter: 'charter',
  open: 'commission',
  government: 'gilt',
  doctrine: 'gilt',
  order: 'order',
  malice: 'malice',
  chair: 'chair',
  wonder: 'wonder',
  belief: 'belief',
  holyCity: 'belief',
  legacy: 'legacy',
  bead: 'bead',
  commission: 'commission',
  timed: 'timed',
  ability: 'leader',
};

/** The mark in a form's seal. An Order wears its deck's suit; the rest their own mark. */
export const FORM_MARK: Readonly<Record<Exclude<InPlayForm, 'order' | 'government' | 'doctrine' | 'ability'>, InPlayMarkId>> = {
  charter: 'commission',
  open: 'commission',
  malice: 'malice',
  chair: 'chair',
  wonder: 'wonder',
  belief: 'belief',
  holyCity: 'holyCity',
  legacy: 'legacy',
  bead: 'bead',
  commission: 'commission',
  timed: 'timed',
};

/** A mark drawn through a CSS mask, so it takes the ink of its piece. */
export function inPlayMarkNode(uri: string, className = 'ip-mark'): HTMLElement {
  const mark = element('span', className);
  mark.setAttribute('aria-hidden', 'true');
  mark.style.setProperty('--ip-mark', `url("${uri}")`);
  return mark;
}

/** The figures of a plate, or nothing for a rule; a faint mark while the figure is being read. */
function figuresNode(plate: readonly PlateFigure[] | undefined, className = 'ip-fig'): HTMLElement {
  const node = element('span', className);
  if (plate === undefined) {
    node.dataset.reading = 'true';
    return node;
  }
  for (const figure of plate) node.append(plateFigureNode(figure));
  return node;
}

/** Options every form takes: the arrival's glow. */
export interface FormOptions {
  /** Arrived since the seat last looked: first in its kind, with the glow (frame A3). */
  fresh?: boolean;
}

/** Marks a form with its key, its ink and its arrival. */
function dress(node: HTMLElement, entry: InPlayEntry, options: FormOptions): HTMLElement {
  node.dataset.key = entry.key;
  node.dataset.ink = FORM_INK[entry.form];
  node.dataset.form = entry.form;
  if (options.fresh === true) node.classList.add('is-fresh');
  return node;
}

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
  foot.append(element('span', 'ip-sub', entry.sub ?? ''), figuresNode(plate));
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
  foot.append(element('span', 'ip-sub', entry.sub ?? ''), figuresNode(plate));
  form.append(foot);
  return form;
}

/** **A legacy's medal**: the medal, a ribbon with the name and its figure. Beads and commissions wear it too. */
export function legacyMedalNode(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined, options: FormOptions & { text?: boolean } = {}): HTMLElement {
  const form = dress(element('div', 'ip-legacy'), entry, options);
  const medal = element('span', 'ip-medal');
  medal.append(inPlayMarkNode(inPlayMarkDataUri(entry.form === 'bead' ? 'bead' : entry.form === 'commission' ? 'commission' : 'legacy')));
  const ribbon = element('div', 'ip-ribbon');
  ribbon.append(element('b', 'ip-name', entry.name));
  if (entry.form !== 'legacy' && entry.sub !== null) ribbon.append(element('small', 'ip-sub', entry.sub));
  if (options.text === true) {
    const text = pieceTextNode(entry);
    if (text !== null) ribbon.append(text);
  }
  ribbon.append(figuresNode(plate));
  form.append(medal, ribbon);
  return form;
}

/** **A temporary effect's tag**: the turn it ends on, the name, where it hangs and its figure. */
export function temporaryTagNode(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined, options: FormOptions & { text?: boolean } = {}): HTMLElement {
  const form = dress(element('div', 'ip-tag'), entry, options);
  const turn = turnsLeftNode(entry.turnsLeft ?? 0, 'ip-turn');
  form.append(turn, element('b', 'ip-name', entry.name));
  if (entry.sub !== null) form.append(element('small', 'ip-sub', entry.sub));
  if (options.text === true) {
    const text = pieceTextNode(entry);
    if (text !== null) form.append(text);
  }
  form.append(figuresNode(plate));
  return form;
}

/** **A malice's card**, for the council's tray: the broken seal, the name, its note and its cost. */
export function maliceCardNode(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined, options: FormOptions = {}): HTMLElement {
  const form = dress(element('div', 'ip-malice'), entry, options);
  const ring = element('span', 'ip-ring');
  ring.append(inPlayMarkNode(inPlayMarkDataUri('malice')));
  form.append(ring, element('b', 'ip-name', entry.name));
  const text = pieceTextNode(entry);
  if (text !== null) form.append(text);
  form.append(figuresNode(plate));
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
      return legacyMedalNode(entry, plate, options);
    case 'timed':
      return temporaryTagNode(entry, plate, options);
    case 'malice':
      return maliceCardNode(entry, plate, options);
    case 'ability':
      return abilityCardNode(entry, plate, options);
    default:
      return abilityCardNode(entry, plate, options);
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

/** **A leader's ability**, shown on hover over the crest: the name, its text and its figure. */
export function abilityCardNode(entry: InPlayEntry, plate: readonly PlateFigure[] | undefined, options: FormOptions = {}): HTMLElement {
  const form = dress(element('div', 'ip-ability-card'), entry, options);
  form.append(element('b', 'ip-name', entry.name));
  const text = pieceTextNode(entry);
  if (text !== null) form.append(text);
  form.append(figuresNode(plate));
  return form;
}

// --- the cards on the board (the fourth pass) ------------------------------------

/** The cards' own words. Plain, and no number inside a sentence. */
export const CARD_WORDS = {
  more: 'more',
  moreLabel: (count: number, what: string) => `${count} more ${what}. Open the full screen view`,
  emptyChairs: 'empty',
  emptyChair: 'an empty chair',
  emptyChairsLabel: (count: number) => `${count} empty chair${count === 1 ? '' : 's'}`,
  researching: 'researching',
  notYet: 'not yet',
  setAside: 'set aside',
  metOnTurn: 'met on turn',
  turnsLeft: 'turns left',
  turnsTo: (most: number) => `to ${most}`,
  turnsWord: 'turns',
  opens: (name: string) => `opens ${name}`,
  paysNothing: 'pays nothing',
  paysNothingYet: 'pays nothing yet',
  nothingYet: 'nothing yet',
  paidOnce: 'paid once',
  kept: 'kept',
  eachTurn: (figure: string, voice: string) => `${figure} ${voice} each turn`,
  noneOf: (voice: string) => `no ${voice}`,
  alsoPays: (voices: string) => `It also pays ${voices}`,
  inNoSum: 'Already counted in your other sources, so it is in no sum here',
  ofThem: (count: number) => `${count} of them`,
  goal: 'Goal',
  reward: 'Reward',
  rewardKept: 'Reward kept',
  paysNow: 'What it pays now',
  chairFrom: (source: string) => `Its chair came from ${source}`,
} as const;

/** One figure on a plate: the number in tabular mono and the voice's mark, in the voice's ink. */
export function inPlayFigureNode(voice: CouncilVoice, amount: number, exact = false, className = 'ip-yf'): HTMLElement {
  const node = element('span', className);
  node.dataset.voice = voice;
  if (amount < 0) node.dataset.sign = 'minus';
  node.title = CARD_WORDS.eachTurn(exactFigure(amount), VOICE_WORDS[voice]);
  node.append(element('b', undefined, exact ? exactFigure(amount) : shortFigure(amount)));
  node.append(
    voice === 'renown' ? renownMarkNode() : voice === 'happiness' || voice === 'authority' ? meterMarkNode(voice) : yieldMarkNode(voice),
  );
  return node;
}

/** Every figure in the fixed order, exact: the full list a hover shows. */
export function inPlayFullListNode(pays: Pays, className = 'ip-full-list'): HTMLElement {
  const node = element('span', className);
  for (const voice of COUNCIL_VOICES) {
    const amount = pays[voice] ?? 0;
    if (amount !== 0) node.append(inPlayFigureNode(voice, amount, true));
  }
  return node;
}

/**
 * **The pay plate** at the foot of every card: a heavy rule, one figure, and a
 * thin stripe on the foot edge for each other voice the object pays, in the
 * fixed order. With nothing to show, the plate holds the idle words, or a
 * faint rule while the figure is being read. A charter's figure is in no sum:
 * a dotted rule and an italic figure.
 */
export function inPlayPlateNode(face: PlateFace, options: { idle?: string; inNoSum?: boolean; reading?: boolean } = {}): HTMLElement {
  const plate = element('span', 'ip-plate');
  if (options.inNoSum === true) plate.classList.add('is-ref');
  if (face.voice !== null) plate.append(inPlayFigureNode(face.voice, face.amount));
  else {
    plate.classList.add('is-idle');
    if (options.reading === true) plate.dataset.reading = 'true';
    else if (options.idle !== undefined && face.others.length === 0) plate.append(element('span', 'ip-idle', options.idle));
  }
  if (face.others.length > 0) {
    const stripes = element('span', 'ip-stripes');
    stripes.setAttribute('aria-hidden', 'true');
    for (const voice of face.others) {
      const stripe = element('i');
      stripe.dataset.voice = voice;
      stripes.append(stripe);
    }
    plate.append(stripes);
  }
  return plate;
}

/** What the screen hands a card beside its object: its small line, its idle words, an open commission's goal. */
export interface CardDetails {
  /** The small line on the card: a met commission's turn, a charter's "opens". */
  note?: { words: string; figure?: string };
  /** The words on an empty plate: "paid once", "pays nothing yet". */
  idle?: string;
  /** An open commission: the goal's measure, its count, and how far it has come. */
  goal?: { words: string; count: string; share: number };
  /** Where an Order's chair came from, when the chair is not the government's own. */
  chairFrom?: string;
}

/** The name on a card, cut to its lines by the stylesheet. */
function cardName(name: string, className = 'ip-card-name'): HTMLElement {
  const node = element('b', className);
  node.append(element('span', undefined, name));
  return node;
}

/** An Order's, a Doctrine's or a malice's card: the frame of its rarity, its engraved device, its name. */
function councilCard(object: InPlayObject, plate: HTMLElement): HTMLElement {
  const entry = object.entry;
  const frame = element('span', 'ip-pc');
  const paper = element('span', 'ip-card-paper');
  const art = element('span', 'ip-art is-device');
  if (entry.form === 'malice') {
    frame.dataset.frame = 'malice';
    art.append(inPlayMarkNode(inPlayMarkDataUri('malice')));
  } else if (entry.card !== null) {
    const model = orderFaceModel(entry.card as Parameters<typeof orderFaceModel>[0], { where: 'played' });
    frame.dataset.frame = model.frame;
    frame.dataset.ink = model.ink;
    art.append(deviceNode(model.suits, (object.pays !== null && headlineVoice(object.pays) !== null) || entry.form === 'doctrine'));
  }
  paper.append(art, cardName(entry.name), plate);
  frame.append(paper);
  return frame;
}

/** The government's banner: its painting or its crown, its name, and its plate. */
function governmentCard(object: InPlayObject, plate: HTMLElement): HTMLElement {
  const frame = element('span', 'ip-pc');
  const window = element('span', 'ip-gov-window');
  const picture = governmentPicture(object.entry.card as GovernmentId);
  if (picture.kind === 'painted') window.style.backgroundImage = `url("${picture.url}")`;
  else {
    const device = deviceNode([GOVERNMENT_SUIT], true);
    window.append(device);
  }
  window.dataset.picture = picture.kind;
  frame.append(window, cardName(object.entry.name), plate);
  return frame;
}

/** A wonder's or an empire building's plate: the picture window, the name band, the plate. */
function plateCard(object: InPlayObject, plate: HTMLElement): HTMLElement {
  const frame = element('span', 'ip-pc');
  frame.append(wonderWindowNode((object.entry.card ?? '') as BuildingId), cardName(object.entry.name, 'ip-band'), plate);
  return frame;
}

/** A belief's arched tablet, and the holy city's share in the same frame. */
function tabletCard(object: InPlayObject, plate: HTMLElement): HTMLElement {
  const frame = element('span', 'ip-pc');
  const holyCity = object.entry.form === 'holyCity';
  frame.append(beliefWindowNode(holyCity ? null : object.entry.card, holyCity ? 'holyCity' : 'belief'), cardName(object.entry.name), plate);
  return frame;
}

/** A legacy's seal with the great person's portrait, on its ribbon; a bead's cap wears the seal with the bead. */
function sealCard(object: InPlayObject, plate: HTMLElement): HTMLElement {
  const frame = element('span', 'ip-pc');
  const seal = element('span', 'ip-medallion');
  const url = object.entry.form === 'legacy' && object.entry.card !== null ? greatPersonPaintingUrl(object.entry.card) : null;
  if (url !== null) {
    seal.dataset.picture = 'painted';
    seal.style.backgroundImage = `url("${url}")`;
  } else seal.append(inPlayMarkNode(inPlayMarkDataUri(object.entry.form === 'bead' ? 'bead' : 'legacy')));
  const ribbon = element('span', 'ip-ribbon-card');
  ribbon.append(cardName(object.entry.name), plate);
  frame.append(seal, ribbon);
  return frame;
}

/** A timed tag: the turns left (the fewest, and to the most for a pile), the name, the plate. */
function tagCard(object: InPlayObject, plate: HTMLElement): HTMLElement {
  const frame = element('span', 'ip-pc');
  const turns = element('span', 'ip-tag-turns');
  const least = object.turns?.least ?? object.entry.turnsLeft ?? 0;
  const most = object.turns?.most ?? least;
  turns.append(element('b', undefined, String(least)), element('small', undefined, most > least ? `${CARD_WORDS.turnsTo(most)} ${CARD_WORDS.turnsWord}` : CARD_WORDS.turnsLeft));
  if (object.entry.endsTurn !== undefined) turns.title = `${IN_PLAY_WORDS.endsTurn} ${object.entry.endsTurn}`;
  frame.append(turns, cardName(object.entry.name), plate);
  return frame;
}

/** The wax seal of a commission: whole once met; a ring that fills as an open one comes along. */
function waxNode(share: number | null): HTMLElement {
  const wax = element('span', share === null ? 'ip-wax' : 'ip-wax is-open');
  wax.setAttribute('aria-hidden', 'true');
  if (share !== null) wax.style.setProperty('--p', String(Math.round(Math.min(1, Math.max(0, share)) * 100)));
  return wax;
}

/** A met commission's scroll: the roll, the seal and the turn, the name, the plate. An open one's: the name, the goal, the progress. */
function scrollCard(object: InPlayObject, plate: HTMLElement, details: CardDetails): HTMLElement {
  const frame = element('span', 'ip-pc');
  const sheet = element('span', 'ip-scroll-sheet');
  if (object.entry.form === 'open') {
    sheet.append(cardName(object.entry.name));
    const goal = element('span', 'ip-goal');
    goal.append(element('span', undefined, details.goal?.words ?? ''));
    const bar = element('span', 'ip-progress');
    bar.setAttribute('aria-hidden', 'true');
    const fill = element('i');
    fill.style.width = `${Math.round(Math.min(1, Math.max(0, details.goal?.share ?? 0)) * 100)}%`;
    bar.append(fill);
    sheet.append(goal, bar, plate);
  } else {
    const seal = element('span', 'ip-scroll-seal');
    const note = element('small');
    note.append(details.note?.words ?? '');
    if (details.note?.figure !== undefined) note.append(' ', element('b', undefined, details.note.figure));
    seal.append(waxNode(null), note);
    sheet.append(seal, cardName(object.entry.name), plate);
  }
  frame.append(element('span', 'ip-scroll-roll'), sheet);
  return frame;
}

/** A charter's deed: the toothed top edge, the charter's seal, what it opens, the name, the plate. */
function deedCard(object: InPlayObject, plate: HTMLElement, details: CardDetails): HTMLElement {
  const frame = element('span', 'ip-pc');
  const inner = element('span', 'ip-deed-in');
  const stamp = element('span', 'ip-deed-stamp');
  stamp.append(charterSealNode());
  const head = element('span', 'ip-deed-head');
  head.append(stamp, element('small', undefined, details.note?.words ?? ''));
  inner.append(head, cardName(object.entry.name), plate);
  frame.append(inner);
  return frame;
}

/** What a card says to a reader who cannot see it: its name, its figure in words, and the other voices it pays. */
export function cardLabel(object: InPlayObject, lens: InPlayLens, details: CardDetails): string {
  const count = object.members.length;
  let words = count > 1 ? `${object.entry.name}, ${CARD_WORDS.ofThem(count)}` : object.entry.name;
  if (object.entry.form === 'open') {
    return `${words}. ${details.goal?.words ?? ''} ${details.goal?.count ?? ''}`.trim();
  }
  const face = plateFace(object.pays, lens);
  if (face.voice !== null) {
    words += `: ${CARD_WORDS.eachTurn(exactFigure(face.amount), VOICE_WORDS[face.voice])}`;
    if (object.inNoSum) words += `. ${CARD_WORDS.inNoSum}`;
  } else if (lens !== null) words += `: ${CARD_WORDS.noneOf(VOICE_WORDS[lens])}`;
  else if (details.idle !== undefined) words += `: ${details.idle}`;
  if (object.entry.waiting !== undefined) words += `. ${object.entry.waiting}`;
  if (face.others.length > 0) words += `. ${CARD_WORDS.alsoPays(face.others.map((voice) => VOICE_WORDS[voice]).join(', '))}`;
  if (details.chairFrom !== undefined) words += `. ${CARD_WORDS.chairFrom(details.chairFrom)}`;
  return words;
}

/**
 * **A card on the board**, in its own frame with the pay plate at its foot.
 * Its width is its kind's (`ShelfMeasures.card`) and its height follows from
 * its kind's shape (`CARD_RATIO`); the stylesheet reads both from
 * `--ip-card-w` and `--ip-card-h`. With a voice pressed, the plate shows that voice, and a card
 * that pays none of it is dimmed. A pile wears its count.
 */
export function inPlayCardNode(
  object: InPlayObject,
  lens: InPlayLens,
  details: CardDetails,
  options: { width: number; fresh?: boolean },
): HTMLElement {
  const card = element('div', 'ip-card');
  card.dataset.key = object.key;
  card.dataset.kind = object.kind;
  card.dataset.form = object.entry.form;
  card.dataset.ink = FORM_INK[object.entry.form];
  // One width, and the height its kind's shape gives it: a card is never stretched to fill a row.
  card.style.setProperty('--ip-card-w', `${options.width}px`);
  card.style.setProperty('--ip-card-h', `${cardHeight(object.kind, options.width)}px`);
  card.tabIndex = -1;
  card.setAttribute('role', 'listitem');
  card.setAttribute('aria-label', cardLabel(object, lens, details));
  if (options.fresh === true) card.classList.add('is-fresh');
  const dim = lens !== null && !paysLens(object, lens);
  if (dim) card.classList.add('is-dim');
  const face = object.entry.form === 'open' ? { voice: null, amount: 0, others: [] } : plateFace(object.pays, lens);
  const plate =
    object.entry.form === 'open'
      ? openPlate(details)
      : inPlayPlateNode(face, { inNoSum: object.inNoSum, reading: object.pays === null, ...(details.idle === undefined || lens !== null ? {} : { idle: details.idle }) });
  let piece: HTMLElement;
  switch (object.entry.form) {
    case 'order':
    case 'doctrine':
    case 'malice':
      piece = councilCard(object, plate);
      break;
    case 'government':
      piece = governmentCard(object, plate);
      break;
    case 'wonder':
      piece = plateCard(object, plate);
      break;
    case 'belief':
    case 'holyCity':
      piece = tabletCard(object, plate);
      break;
    case 'legacy':
    case 'bead':
      piece = sealCard(object, plate);
      break;
    case 'timed':
      piece = tagCard(object, plate);
      break;
    case 'commission':
    case 'open':
      piece = scrollCard(object, plate, details);
      break;
    case 'charter':
      piece = deedCard(object, plate, details);
      break;
    default:
      piece = element('span', 'ip-pc');
      piece.append(cardName(object.entry.name), plate);
  }
  card.append(piece);
  if (object.members.length > 1) {
    card.classList.add('is-pile');
    card.append(element('span', 'ip-count', `×${object.members.length}`));
  }
  return card;
}

/** An open commission's plate: its count, "have / need", in tabular mono. No yield figure. */
function openPlate(details: CardDetails): HTMLElement {
  const plate = element('span', 'ip-plate is-count');
  plate.append(element('span', 'ip-have', details.goal?.count ?? ''));
  return plate;
}

/** **The "more" tile**: how many of a kind are not shown. It opens the full screen view on the kind's tab. */
export function inPlayMoreNode(count: number, what: string): HTMLButtonElement {
  const more = element('button', 'ip-more-tile') as HTMLButtonElement;
  more.type = 'button';
  more.tabIndex = -1;
  more.setAttribute('aria-label', CARD_WORDS.moreLabel(count, what));
  more.append(element('b', undefined, String(count)), element('span', undefined, CARD_WORDS.more));
  return more;
}

/**
 * **The empty chairs' tile**: how many chairs hold no card, beside the
 * council's Orders. In the full screen view each empty chair is one tile in a
 * card's place (`single`), with no count.
 */
export function inPlayEmptyChairsNode(count: number, sources: readonly string[], single = false): HTMLElement {
  const tile = element('div', single ? 'ip-chairs-tile is-chair' : 'ip-chairs-tile');
  tile.tabIndex = -1;
  tile.setAttribute('role', 'listitem');
  const label = [single ? CARD_WORDS.emptyChair : CARD_WORDS.emptyChairsLabel(count), ...sources.map((source) => CARD_WORDS.chairFrom(source))].join('. ');
  tile.setAttribute('aria-label', label);
  tile.title = label;
  if (single) tile.append(element('span', undefined, CARD_WORDS.emptyChair));
  else tile.append(element('b', undefined, String(count)), element('span', undefined, CARD_WORDS.emptyChairs));
  return tile;
}

// --- the full faces of the new forms -----------------------------------------------

/** One line of a scroll: a small label, then its words through the describers. */
function scrollLine(label: string, text: string): HTMLElement {
  const line = element('p', 'ip-scroll-line');
  const words = element('span');
  setDescriptorText(words, text, { linked: false });
  line.append(element('b', undefined, label), ' ', words);
  return line;
}

/**
 * **A commission's full face**: the scroll with its name, its goal and its
 * reward, and at its foot the turn it was met and what it pays now, or the
 * measure of an open one with "have / need" and its progress.
 */
export function scrollFaceNode(
  object: InPlayObject,
  parts: { goal: string; reward: string; met: boolean; foot: string; figure: string; share: number; pays: Pays | null },
): HTMLElement {
  const face = element('div', parts.met ? 'ip-scroll-face is-met' : 'ip-scroll-face is-open');
  face.dataset.form = object.entry.form;
  face.dataset.ink = FORM_INK[object.entry.form];
  const sheet = element('div', 'ip-scroll-face-sheet');
  sheet.append(element('b', 'ip-name', object.entry.name));
  sheet.append(scrollLine(CARD_WORDS.goal, parts.goal), scrollLine(parts.met ? CARD_WORDS.rewardKept : CARD_WORDS.reward, parts.reward));
  if (!parts.met) {
    const bar = element('div', 'ip-progress');
    const fill = element('i');
    fill.style.width = `${Math.round(Math.min(1, Math.max(0, parts.share)) * 100)}%`;
    bar.append(fill);
    sheet.append(bar);
  }
  const foot = element('div', 'ip-foot');
  foot.append(element('span', 'ip-sub', parts.foot));
  if (parts.pays !== null && headlineVoice(parts.pays) !== null) foot.append(inPlayFullListNode(parts.pays));
  else if (parts.figure !== '') foot.append(element('span', 'ip-have', parts.figure));
  sheet.append(foot);
  face.append(element('div', 'ip-scroll-roll'), sheet);
  return face;
}

/**
 * **A charter's full face**: the deed with its seal, its name, what it opens
 * and where that stands, its own sentences, and what its building or
 * technology pays now, in full and marked as in no sum.
 */
export function deedFaceNode(
  object: InPlayObject,
  parts: { opens: string; standing: string | null; clauses: readonly { text: string }[] },
): HTMLElement {
  const face = element('div', 'ip-deed-face');
  face.dataset.form = 'charter';
  face.dataset.ink = FORM_INK.charter;
  const inner = element('div', 'ip-deed-in');
  const head = element('div', 'ip-deed-head');
  const stamp = element('span', 'ip-deed-stamp');
  stamp.append(charterSealNode());
  const title = element('div');
  title.append(element('b', 'ip-name', object.entry.name));
  const opens = element('span', 'ip-sub');
  setDescriptorText(opens, parts.opens, { linked: false });
  title.append(opens);
  if (parts.standing !== null) title.append(element('span', 'ip-sub ip-standing', parts.standing));
  head.append(stamp, title);
  inner.append(head);
  if (parts.clauses.length > 0) {
    const text = element('div', 'ip-text');
    for (const clause of parts.clauses) {
      const line = element('p');
      setDescriptorText(line, clause.text, { linked: false });
      text.append(line);
    }
    inner.append(text);
  }
  const pays = element('div', 'ip-deed-pays');
  if (object.pays !== null && headlineVoice(object.pays) !== null) {
    pays.append(element('small', undefined, CARD_WORDS.paysNow), inPlayFullListNode(object.pays, 'ip-full-list is-ref'), element('small', undefined, CARD_WORDS.inNoSum));
  } else pays.append(element('small', undefined, CARD_WORDS.paysNothingYet));
  inner.append(pays);
  face.append(inner);
  return face;
}

/** **A pile's full face**: its first member's tag with its text, and under it each member, where it hangs, its turns and its figure. */
export function pileFaceNode(object: InPlayObject, plates: (entry: InPlayEntry) => readonly PlateFigure[] | undefined, lens: InPlayLens): HTMLElement {
  const holder = element('div', 'ip-pile-face');
  holder.append(temporaryTagNode(object.entry, plates(object.entry), { text: true }));
  const roster = element('div', 'ip-roster');
  for (const member of object.members) {
    const row = element('div');
    row.append(element('span', undefined, `${member.sub ?? ''} · ${member.turnsLeft ?? 0} ${CARD_WORDS.turnsWord}`));
    const own: Pays = {};
    for (const figure of plates(member) ?? []) own[figure.voice] = figure.amount;
    const voice = lens ?? headlineVoice(own);
    if (voice !== null && (own[voice] ?? 0) !== 0) row.append(inPlayFigureNode(voice, own[voice]!, true));
    roster.append(row);
  }
  holder.append(roster);
  return holder;
}

/** The name of what a charter opens, in plain words: a technology, a building, works, a unit or rites. */
export function charterThingName(id: OrderId): string {
  const unlocks = orderDef(id).charter?.unlocks;
  if (unlocks === undefined) return '';
  if (unlocks.tech !== undefined) return techDef(unlocks.tech).name;
  if (unlocks.building !== undefined) return buildingDef(unlocks.building).name;
  const works = charterImprovements(orderDef(id).charter);
  if (works.length > 0) return works.map((work) => improvementDef(work).name).join(', ');
  if (unlocks.unit !== undefined) return unitDef(unlocks.unit).name;
  return (unlocks.rites ?? []).map((rite) => riteDef(rite).name).join(', ');
}

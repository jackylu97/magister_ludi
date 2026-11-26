/**
 * **The In play screen's forms**: the marks, every card of the board in its
 * own frame with the pay plate at its foot (one figure and a stripe for each
 * other voice, version (b) of the fourth pass, approved 2026-11-26), the
 * plate's other states, and the full faces a hover shows. Drawn by the
 * functions the screen draws with (`src/ui/inPlayForms.ts`), on the screen's
 * dark cloth, with sample figures.
 *
 * A wonder's picture window shows the engraved stand-in, the one answer
 * `wonderPicture` gives without a painting; when a wonder has a painted
 * picture, the same window shows it.
 */
import '../ui/inPlayScreen.css';

import { IN_PLAY_MARK_IDS, IN_PLAY_MARKS, inPlayMarkDataUri } from '../art/inPlayMarks';
import { BUILDING_IDS, isWonder } from '../sim/buildingData';
import { GREAT_PERSON_IDS, greatPersonDef } from '../sim/greatPeopleData';
import { MALICE_IDS, maliceDef } from '../sim/maliceData';
import { BELIEF_IDS, RITE_IDS, beliefDef, riteDef } from '../sim/religionData';
import { buildingDef } from '../sim/buildingData';
import { ORDER_IDS, orderDef, orderIsDealt } from '../sim/statecraftData';
import { TRIUMPH_IDS, triumphDef } from '../sim/triumphData';
import { type BoardKind, type InPlayObject, type Pays, shelfMeasures } from '../ui/inPlayBoard';
import type { InPlayEntry, InPlayForm, InPlayKind } from '../ui/inPlayPieces';
import {
  CARD_WORDS,
  beliefTabletNode,
  deedFaceNode,
  inPlayCardNode,
  inPlayEmptyChairsNode,
  inPlayMoreNode,
  legacyMedalNode,
  maliceCardNode,
  temporaryTagNode,
  wonderPlateNode,
  scrollFaceNode,
} from '../ui/inPlayForms';
import type { PlateFigure } from '../ui/orderFace';
import { wonderPlatePage } from '../ui/wonderPlate';
import { block, element, markCell, markGrid } from './sheet';

/** A sample piece: the fields the forms read, and nothing that leads anywhere. */
function sample(form: InPlayForm, kind: InPlayKind, name: string, card: string | null, extra: Partial<InPlayEntry> = {}): InPlayEntry {
  return {
    key: `sample:${form}:${name}`,
    kind,
    group: 'standing',
    form,
    name,
    sub: null,
    card,
    piece: null,
    subject: null,
    link: null,
    ...extra,
  } as InPlayEntry;
}

/** A dark plate the forms stand on, as the screen's cloth. */
function cloth(into: HTMLElement): HTMLElement {
  const node = element('div', 'ip-gallery-cloth');
  into.append(node);
  return node;
}

/** One form with its caption. */
function figure(into: HTMLElement, form: HTMLElement, caption: string): void {
  const cell = element('figure', 'ip-gallery-figure');
  cell.append(form, element('figcaption', undefined, caption));
  into.append(cell);
}

const PAYS: PlateFigure[] = [
  { voice: 'food', amount: 14 },
  { voice: 'science', amount: 7 },
];
const METERS: PlateFigure[] = [
  { voice: 'culture', amount: 3 },
  { voice: 'happiness', amount: 1 },
];
const COST: PlateFigure[] = [
  { voice: 'science', amount: -10 },
  { voice: 'happiness', amount: -6 },
];

export function drawInPlayForms(into: HTMLElement): void {
  // The marks.
  const grid = markGrid(
    block(
      into,
      'The marks — src/art/inPlayMarks.ts',
      'The device in each full face, the line of hills in a wonder’s and an empire building’s window, and the door on the corner panel. Each is masked to the ink of its piece.',
    ),
  );
  for (const id of IN_PLAY_MARK_IDS) markCell(grid, id, inPlayMarkDataUri(id), IN_PLAY_MARKS[id].note);

  const wonder = BUILDING_IDS.find((id) => isWonder(id))!;
  const belief = BELIEF_IDS[0]!;
  const person = GREAT_PERSON_IDS[0]!;
  const rite = RITE_IDS[0]!;
  const malice = MALICE_IDS[0]!;
  const order = ORDER_IDS.find((id) => orderIsDealt(id))!;

  // The full faces.
  const tops = cloth(
    block(
      into,
      'The full faces — src/ui/inPlayForms.ts',
      'What a hover or the keyboard shows over a card, and what flies to the door when a piece arrives: a wonder’s plate with its picture window (the engraved stand-in until each wonder has a picture), a belief’s tablet, a legacy’s medal and a timed tag with the turns it has left. The figures are samples; happiness and authority are in the ink of the text.',
    ),
  );
  figure(tops, wonderPlateNode(sample('wonder', 'wonder', buildingDef(wonder).name, wonder, { sub: 'with Cusco' }), PAYS), 'a wonder’s plate');
  figure(tops, beliefTabletNode(sample('belief', 'belief', beliefDef(belief).name, belief, { sub: 'pantheon' }), METERS), 'a belief’s tablet');
  figure(tops, beliefTabletNode(sample('holyCity', 'belief', 'Holy city: Cusco', null, { sub: 'the Way of the Grain' }), [{ voice: 'faith', amount: 5 }]), 'the holy city’s share');
  figure(tops, legacyMedalNode(sample('legacy', 'legacy', greatPersonDef(person).name, person, { sub: 'legacy' }), [{ voice: 'science', amount: 21 }]), 'a legacy’s medal');
  figure(tops, legacyMedalNode(sample('bead', 'legacy', 'The Great Games', null, { sub: 'bead' }), [{ voice: 'happiness', amount: 5 }]), 'a bead’s cap, on a medal');
  figure(tops, temporaryTagNode(sample('timed', 'timed', riteDef(rite).name, rite, { sub: 'Quito', endsTurn: 81 }), [{ voice: 'food', amount: 21 }]), 'a timed tag');

  // The same faces with their text, as the hover shows them.
  const full = cloth(block(into, 'With their text', 'The same faces with the piece’s own sentences, as the hover shows them. A malice wears its own card.'));
  figure(full, wonderPlateNode(sample('wonder', 'wonder', buildingDef(wonder).name, wonder, { sub: 'with Cusco' }), PAYS, { text: true }), 'a wonder, on hover');
  figure(full, beliefTabletNode(sample('belief', 'belief', beliefDef(belief).name, belief, { sub: 'pantheon' }), METERS, { text: true }), 'a belief, on hover');
  figure(full, maliceCardNode(sample('malice', 'order', maliceDef(malice).name, malice), COST), 'a malice, on hover');

  // The cards on the board, one of each kind, in their frames.
  const board = cloth(
    block(
      into,
      'The cards on the board — src/ui/inPlayForms.ts',
      'Every kind keeps its own frame, and every card has the same pay plate at its foot: one figure in tabular mono, in the voice’s ink, with its mark, and a thin stripe on the foot edge for each other voice it pays, in the fixed order (food, production, gold, science, culture, faith, happiness, authority, renown). The figures are samples.',
    ),
  );
  const many: Pays = { food: 5, production: 808, gold: 28, science: 74, culture: 85, happiness: 4 };
  // Each card at its board width at 1280 by 720; its height is its kind's shape.
  const card = (entry: InPlayEntry, kind: BoardKind, pays: Pays | null, caption: string, extra: Partial<InPlayObject> = {}, details = {}): void => {
    const object: InPlayObject = { key: entry.key, kind, entry, members: [entry], pays, inNoSum: false, ...extra };
    figure(board, inPlayCardNode(object, null, details, { width: shelfMeasures(1280).card[kind] }), caption);
  };
  card(sample('wonder', 'wonder', buildingDef(wonder).name, wonder), 'wonder', many, 'a wonder: its plate, picture and name band');
  const empire = BUILDING_IDS.find((id) => !isWonder(id) && buildingDef(id).empireBuilding === true);
  if (empire !== undefined) card(sample('wonder', 'building', buildingDef(empire).name, empire), 'building', { culture: 3, happiness: 2 }, 'an empire building: the engraved mark');
  card(sample('legacy', 'legacy', greatPersonDef(person).name, person), 'legacy', { science: 1240, culture: 12 }, 'a legacy: the portrait seal on its ribbon');
  card(sample('belief', 'belief', beliefDef(belief).name, belief), 'belief', { faith: 85 }, 'a belief: the arched tablet');
  card(sample('order', 'order', orderDef(order).name, order), 'order', { science: 949, culture: 18 }, 'an Order, in its rarity’s frame');
  card(sample('malice', 'order', maliceDef(malice).name, malice), 'order', { science: -10, happiness: -6 }, 'a malice: a loss in the debit red');
  card(sample('commission', 'met', 'The Measure of the Land', null, { metTurn: 100 }), 'met', { science: 424 }, 'a met commission: the scroll and its seal', {}, { note: { words: CARD_WORDS.metOnTurn, figure: '100' } });
  card(sample('commission', 'met', 'The Golden Bull', null, { metTurn: 89 }), 'met', {}, 'a reward paid once: no figure', {}, { note: { words: CARD_WORDS.metOnTurn, figure: '89' }, idle: CARD_WORDS.paidOnce });
  card(sample('charter', 'charter', 'The Chantries', null), 'charter', { culture: 36, faith: 36 }, 'a charter: the deed, its figure in no sum', { inNoSum: true }, { note: { words: CARD_WORDS.opens('the Chapel') } });
  const tag = sample('timed', 'timed', riteDef(rite).name, rite, { sub: 'Quito', turnsLeft: 10, endsTurn: 110 });
  card(tag, 'timed', { science: 382, faith: 12 }, 'a pile of one rite in five towns', { key: 'pile:sample', members: [tag, tag, tag, tag, tag], turns: { least: 10, most: 20 } });
  card(sample('open', 'open', 'The Strongroom', null), 'open', {}, 'an open commission: its goal and progress', {}, { goal: { words: 'gold in your treasury', count: '1.4k / 1.5k', share: 0.92 } });
  const tiles = element('div', 'ip-run');
  tiles.style.setProperty('height', '118px');
  tiles.append(inPlayMoreNode(9, 'Orders'), inPlayEmptyChairsNode(3, []));
  figure(board, tiles, 'the “more” tile, and the empty chairs');

  // The plate with a voice pressed: that voice on every card, the rest dimmed.
  const pressed = cloth(
    block(into, 'With science pressed', 'A press on a total in the head shows that voice on every plate. A card that pays none of it is dimmed and goes last; its stripes still say what it does pay.'),
  );
  for (const [pays, caption] of [
    [{ science: 949, culture: 18 }, 'pays science'],
    [{ production: 612 }, 'pays none of it'],
  ] as const) {
    const entry = sample('order', 'order', orderDef(order).name, order);
    const node = inPlayCardNode({ key: `${entry.key}:${caption}`, kind: 'order', entry, members: [entry], pays, inNoSum: false }, 'science', {}, { width: shelfMeasures(1280).card.order });
    figure(pressed, node, caption);
  }

  // The full faces of the new forms.
  const faces = cloth(block(into, 'The scroll and the deed, in full', 'On hover or focus: a commission’s goal and reward, and a charter’s own sentences with what its building or technology pays now, marked as in no sum.'));
  const met = sample('commission', 'met', 'The Measure of the Land', null, { metTurn: 100 });
  figure(
    faces,
    scrollFaceNode(
      { key: met.key, kind: 'met', entry: met, members: [met], pays: { science: 424 }, inNoSum: false },
      { goal: 'Own a hundred and twenty hexes.', reward: '+1 science in every city per thirty hexes in your borders', met: true, foot: `${CARD_WORDS.metOnTurn} 100`, figure: '', share: 1, pays: { science: 424 } },
    ),
    'a met commission',
  );
  const deed = sample('charter', 'charter', 'The Chantries', null);
  figure(
    faces,
    deedFaceNode(
      { key: deed.key, kind: 'charter', entry: deed, members: [deed], pays: { culture: 36, faith: 36 }, inNoSum: true },
      { opens: 'Opens the Chapel, a building', standing: null, clauses: [{ text: 'You may build the Chapel.' }] },
    ),
    'a charter',
  );

  // The wonder plate (frame A1): the age plate's lapis page.
  const page = block(
    into,
    'The wonder plate — src/ui/wonderPlate.ts',
    'A wonder your town has finished, on the age plate’s lapis page: its picture in a window of exactly 16:9, its name, the town, the turn, what it pays each turn, and the Triumph it earned as one renown line (no second page). Its text stays on In play. Continue sends it flying to the In play door. Its picture is the one `wonderPicture` gives.',
  );
  const stage = element('div', 'age-plate-overlay ip-gallery-plate');
  // The Triumph a finished wonder earns, found by its trigger as the plate's pairing finds it.
  const marvel = TRIUMPH_IDS.find((id) => triumphDef(id).when.kind === 'wonderCompleted');
  stage.append(
    wonderPlatePage(
      {
        building: wonder,
        entry: sample('wonder', 'wonder', buildingDef(wonder).name, wonder, { sub: 'with Quito' }),
        plate: PAYS,
        town: 'Quito',
        turn: 74,
        triumph: marvel === undefined ? null : { name: triumphDef(marvel).name, pays: triumphDef(marvel).pays },
      },
      () => {},
    ),
  );
  page.append(stage);
}

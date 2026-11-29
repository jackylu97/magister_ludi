/**
 * **The In play screen's forms** (stage 3 of the Council and In play board,
 * `docs/plans/mockups/scholars-study/council-and-in-play/`): the marks, a
 * wonder's plate, a belief's tablet, a legacy's medal, a commission's medal, a
 * charter's deed, a temporary tag, the tucked edge in every ink, the "more"
 * edge, an arrival's glow, and the yield preview every piece wears at rest
 * (one headline figure, and a thin stripe for each other voice). Drawn by the
 * functions the screen draws with (`src/ui/inPlayForms.ts`), on the screen's
 * dark cloth, with sample figures.
 *
 * A wonder's picture window shows the engraved stand-in, the one answer
 * `wonderPicture` gives today; when a wonder has a painted picture, the same
 * window shows it.
 */
import '../ui/inPlayScreen.css';

import { IN_PLAY_MARK_IDS, IN_PLAY_MARKS, inPlayMarkDataUri } from '../art/inPlayMarks';
import { BUILDING_IDS, isWonder } from '../sim/buildingData';
import { GREAT_PERSON_IDS, greatPersonDef } from '../sim/greatPeopleData';
import { BELIEF_IDS, RITE_IDS, beliefDef, riteDef } from '../sim/religionData';
import { buildingDef } from '../sim/buildingData';
import { ORDER_IDS, orderDef, orderIsDealt } from '../sim/statecraftData';
import { TRIUMPH_IDS, triumphDef } from '../sim/triumphData';
import type { InPlayEntry, InPlayForm, InPlayStackId } from '../ui/inPlayPieces';
import {
  beliefTabletNode,
  charterDeedNode,
  edgeNode,
  legacyMedalNode,
  moreEdgeNode,
  temporaryTagNode,
  wonderPlateNode,
} from '../ui/inPlayForms';
import type { PlateFigure } from '../ui/orderFace';
import { wonderPlatePage } from '../ui/wonderPlate';
import { block, element, markCell, markGrid } from './sheet';

/** A sample piece: the fields the forms read, and nothing that leads anywhere. */
function sample(form: InPlayForm, stack: InPlayStackId, name: string, card: string | null, extra: Partial<InPlayEntry> = {}): InPlayEntry {
  return {
    key: `sample:${form}:${name}`,
    stack,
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
/** A sample open commission's goal, as the screen reads it from the commission's slip. */
const GOAL = { words: 'gold in your treasury', count: '1.4k / 1.5k', share: 0.92 };

export function drawInPlayForms(into: HTMLElement): void {
  // The marks.
  const grid = markGrid(
    block(
      into,
      'The marks — src/art/inPlayMarks.ts',
      'The seal on each tucked edge, the device in each form, the line of hills in a wonder’s window, and the door on the corner panel. Each is masked to the ink of its piece.',
    ),
  );
  for (const id of IN_PLAY_MARK_IDS) markCell(grid, id, inPlayMarkDataUri(id), IN_PLAY_MARKS[id].note);

  const wonder = BUILDING_IDS.find((id) => isWonder(id))!;
  const belief = BELIEF_IDS[0]!;
  const person = GREAT_PERSON_IDS[0]!;
  const rite = RITE_IDS[0]!;
  const order = ORDER_IDS.find((id) => orderIsDealt(id))!;
  const commission = ORDER_IDS.find((id) => orderDef(id).commission !== undefined);
  const charter = ORDER_IDS.find((id) => orderDef(id).charter !== undefined);

  // The top forms.
  const tops = cloth(
    block(
      into,
      'The top forms — src/ui/inPlayForms.ts',
      'The piece on top of each stack, in its own form: a wonder’s plate with its picture window (the engraved stand-in until each wonder has a picture), a belief’s tablet, a legacy’s medal, a commission’s medal, a charter’s deed and a temporary tag with the turns it has left. At rest each shows the yield preview: one headline figure in tabular mono, and a thin stripe under it for each other voice it pays, in the fixed order. A charter’s figure is in no sum: italic, on a dotted rule. The figures are samples.',
    ),
  );
  figure(tops, wonderPlateNode(sample('wonder', 'wonders', buildingDef(wonder).name, wonder, { sub: 'with Cusco' }), PAYS), 'a wonder’s plate');
  figure(tops, beliefTabletNode(sample('belief', 'beliefs', beliefDef(belief).name, belief, { sub: 'pantheon' }), METERS), 'a belief’s tablet');
  figure(tops, beliefTabletNode(sample('holyCity', 'beliefs', 'Holy city: Cusco', null, { sub: 'the Way of the Grain' }), [{ voice: 'faith', amount: 5 }]), 'the holy city’s share');
  figure(tops, legacyMedalNode(sample('legacy', 'legacies', greatPersonDef(person).name, person, { sub: 'legacy' }), [{ voice: 'science', amount: 21 }]), 'a legacy’s medal');
  figure(tops, legacyMedalNode(sample('commission', 'commissions', 'The Measure of the Land', commission ?? null, { sub: 'commission' }), [{ voice: 'science', amount: 424 }, { voice: 'culture', amount: 12 }]), 'a met commission’s medal');
  figure(tops, legacyMedalNode(sample('open', 'commissions', 'The Strongroom', null, { sub: 'open commission' }), undefined, { goal: GOAL }), 'an open commission: its goal and how far it has come');
  figure(tops, charterDeedNode(sample('charter', 'charters', 'The Chantries', charter ?? null, { sub: 'opens Chapel' }), [{ voice: 'culture', amount: 36 }, { voice: 'faith', amount: 36 }]), 'a charter’s deed, its figure in no sum');
  figure(tops, temporaryTagNode(sample('timed', 'temporary', riteDef(rite).name, rite, { sub: 'Quito', endsTurn: 81 }), [{ voice: 'food', amount: 21 }]), 'a temporary tag');

  // The full forms, as the tray and the hover show them.
  const full = cloth(
    block(into, 'With their text', 'The same forms with the piece’s own sentences and every figure, as the tray and the hover show them.'),
  );
  figure(full, wonderPlateNode(sample('wonder', 'wonders', buildingDef(wonder).name, wonder, { sub: 'with Cusco' }), PAYS, { text: true }), 'a wonder, in the tray');
  figure(full, beliefTabletNode(sample('belief', 'beliefs', beliefDef(belief).name, belief, { sub: 'pantheon' }), METERS, { text: true }), 'a belief, in the tray');
  if (charter !== undefined) {
    figure(full, charterDeedNode(sample('charter', 'charters', orderDef(charter).name, charter, { sub: 'opens Chapel' }), [{ voice: 'culture', amount: 36 }, { voice: 'faith', amount: 36 }], { text: true }), 'a charter, in the tray');
  }

  // The edges.
  const edges = cloth(
    block(
      into,
      'The tucked edge, in every ink',
      'Every piece under a stack’s top is one edge of 206 by 46 px: a seal, the name, and at its foot the small line and the yield preview (the user: “each card the same size”). A rule shows its name and no figure. A council edge counts its chair; a temporary edge carries the turns it has left; an open commission’s carries its goal and its count; a stack of more than eight edges ends in the “more” edge.',
    ),
  );
  const column = element('div', 'ip-pile');
  edges.append(column);
  column.append(edgeNode(sample('order', 'council', orderDef(order).name, order, { chair: 1 }), PAYS, { first: true }));
  column.append(edgeNode(sample('chair', 'council', 'an empty chair', null, { chair: 3 }), []));
  column.append(edgeNode(sample('wonder', 'wonders', buildingDef(wonder).name, wonder, { sub: 'with Cusco' }), [{ voice: 'production', amount: 11 }, { voice: 'authority', amount: 2 }]));
  column.append(edgeNode(sample('charter', 'charters', 'The Chantries', null, { sub: 'opens Chapel' }), [{ voice: 'faith', amount: 36 }]));
  column.append(edgeNode(sample('belief', 'beliefs', beliefDef(belief).name, belief, { sub: 'pantheon' }), []));
  column.append(edgeNode(sample('legacy', 'legacies', greatPersonDef(person).name, person, { sub: 'legacy' }), [{ voice: 'gold', amount: 120 }, { voice: 'happiness', amount: 24 }]));
  column.append(edgeNode(sample('open', 'commissions', 'The Strongroom', null), undefined, { goal: GOAL }));
  column.append(edgeNode(sample('timed', 'temporary', riteDef(rite).name, rite, { sub: 'Quito', endsTurn: 108 }), undefined));
  column.append(moreEdgeNode(4));
  const fresh = element('div', 'ip-pile');
  fresh.append(edgeNode(sample('wonder', 'wonders', buildingDef(wonder).name, wonder, { sub: 'with Quito' }), PAYS, { first: true, fresh: true }));
  figure(edges, fresh, 'an arrival, on top with its glow (frame A3)');
  // Many figures: the edge shows the largest, and a stripe for each of the rest.
  const many: PlateFigure[] = [
    { voice: 'food', amount: 5 },
    { voice: 'production', amount: 53 },
    { voice: 'gold', amount: 28 },
    { voice: 'science', amount: 74 },
    { voice: 'culture', amount: 85 },
    { voice: 'faith', amount: 23 },
    { voice: 'happiness', amount: 4 },
  ];
  const tall = element('div', 'ip-pile');
  tall.append(edgeNode(sample('legacy', 'legacies', greatPersonDef(person).name, person, { sub: 'legacy' }), many, { first: true }));
  tall.append(edgeNode(sample('holyCity', 'beliefs', 'Holy city: Cusco', null, { sub: 'the Way of the Grain' }), [{ voice: 'gold', amount: 2 }, { voice: 'faith', amount: 5 }]));
  figure(edges, tall, 'seven voices: one figure and six stripes');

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
        entry: sample('wonder', 'wonders', buildingDef(wonder).name, wonder, { sub: 'with Quito' }),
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

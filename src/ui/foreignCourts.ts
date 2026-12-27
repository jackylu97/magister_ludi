/** The court chart and town register use the same position as the trade table. */
import { hasMetSeat } from '../sim/diplomacy';
import { INDEPENDENT_RULES, independentDef } from '../sim/independentData';
import { courtOf, independentAt } from '../sim/independents';
import { seatName, seatPeople } from '../sim/leaderData';
import { ALLIANCE_NAME, pactBetween, pactProposal, allianceTurn, type AllianceType, type PactAsk } from '../sim/pacts';
import { answerPactError } from '../sim/pactVerbs';
import { RULES } from '../sim/rulesData';
import { playerById, type GameState } from '../sim/state';
import { cardBehaviorRule } from '../sim/statecraft/evaluator';
import { courtRelations, type CourtRelations } from './courtRelations';
import { yieldMarkDataUri } from '../art/yieldMarks';
import { courtMarkDataUri } from '../art/courtMarks';
import { meterMarkDataUri } from '../art/meterMarks';
import { element as el } from './dom';
import { leaderPortraitFace, leaderPortraitUrl } from './leaderPortraits';
import { pactView } from './pactCard';
import { townPaintingUrl } from './townPaintings';
import { metTowns, questWords } from './townSheet';
import { yieldTextNodes } from './yieldMark';
import './foreignCourts.css';

export type CourtPage = 'trade' | 'relations' | 'towns';
export type CourtFilter = Relation | 'all';
export type Relation = 'war' | 'friends' | 'alliance' | 'truce' | 'peace';
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const turns = (n: number) => n + (n === 1 ? ' turn' : ' turns');
const legend: Record<Relation, string> = {
  alliance: 'Alliance',
  friends: 'Friends',
  war: 'At war',
  truce: 'Truce',
  peace: 'At peace',
};

function action(text: string, key: string, run: () => void, cls = 'fc-action'): HTMLButtonElement {
  const b = el('button', cls, text);
  b.type = 'button';
  b.dataset.focus = key;
  b.addEventListener('click', run);
  return b;
}
function group(label: string, cls: string) {
  const box = el('div', cls);
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', label);
  return box;
}
function mark(url: string) {
  const node = el('i', 'fc-mark');
  node.setAttribute('aria-hidden', 'true');
  node.style.setProperty('--symbol', 'url("' + url + '")');
  return node;
}
const marks: Record<AllianceType, string> = {
  trade: yieldMarkDataUri('gold'),
  culture: yieldMarkDataUri('culture'),
  learning: yieldMarkDataUri('science'),
  faith: yieldMarkDataUri('faith'),
  defence: meterMarkDataUri('authority'),
};

/**
 * A leader's name as the narrow list of courts prints it: the words before
 * " the " or " of " ("Alexander the Great" is "Alexander"), and the first word
 * of a name still longer than eleven letters ("Jayavarman VII" is
 * "Jayavarman"). The list's label and the screen reader say the whole name.
 */
export function shortName(name: string): string {
  const cut = name.split(/ (?:the|of) /)[0] ?? name;
  return cut.length > 11 ? (cut.split(' ')[0] ?? cut) : cut;
}

export function knownCourts(seat: number, courts: readonly CourtRelations[]) {
  return [seat, ...courts.map((row) => row.playerId)];
}

/** Use exactly the ties in the player's register. The register has no row
 * for the player, so read the other side when the player is selected. */
export function relation(
  state: GameState,
  courts: readonly CourtRelations[],
  a: number,
  b: number,
): { kind: Relation; name: string; detail: string } {
  const row = courts.find((c) => c.playerId === a) ?? courts.find((c) => c.playerId === b);
  if (row) {
    const other = row.playerId === a ? b : a;
    const war = row.wars.find((tie) => tie.playerId === other);
    if (war) return { kind: 'war', name: legend.war, detail: capital(war.note) };
    const truce = row.truces.find((tie) => tie.playerId === other);
    if (truce) return { kind: 'truce', name: legend.truce, detail: truce.note };
    if (row.friends.some((tie) => tie.playerId === other) || row.allies.some((tie) => tie.playerId === other)) {
      const pact = pactBetween(state, a, b)!;
      return {
        kind: pact.alliance ? 'alliance' : 'friends',
        name: pact.alliance ? capital(ALLIANCE_NAME[pact.alliance]) : legend.friends,
        detail: (pact.notice ? 'Ends after turn ' : 'Renews after turn ') + pact.untilTurn,
      };
    }
  }
  return { kind: 'peace', name: legend.peace, detail: '' };
}

function imageOf(state: GameState, id: number, cls: string) {
  const player = playerById(state, id)!;
  const leader = player.leader;
  const url = leader && leaderPortraitUrl(leader);
  const picture = el('span', cls);
  picture.style.setProperty('--coat', player.color);
  if (url && leader) {
    const { x, y } = leaderPortraitFace(leader);
    picture.style.backgroundImage = 'url("' + url + '")';
    picture.style.backgroundPosition = x * 100 + '% ' + y * 100 + '%';
  } else picture.textContent = seatName(state, id)[0];
  picture.setAttribute('aria-hidden', 'true');
  return picture;
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  return node;
}

// Place the leader being read in the middle. The others sit far enough
// apart that even the back row's strings have room beside the centrepiece.
function tablePositions(ids: number[], focus: number, overview: boolean) {
  const count = overview ? ids.length : ids.length - 1;
  const many = ids.length > 7;
  const circle = Array.from({ length: count }, (_, i) => {
    const angle = ((i + (count % 2 === 0 ? 0.5 : 0.25)) * 2 * Math.PI) / count - Math.PI / 2;
    return {
      x: 500 + Math.cos(angle) * (many ? 406 : 396),
      y: 460 + Math.sin(angle) * (many ? 368 : 355),
    };
  });
  if (overview) return circle;
  // With an odd number of outer players, put one on the right rather
  // than directly behind the centre piece.
  const layouts: Record<number, number[][]> = {
    1: [[748, 460]],
    2: [
      [145, 460],
      [855, 460],
    ],
    3: [
      [190, 145],
      [830, 460],
      [190, 775],
    ],
    4: [
      [180, 150],
      [820, 150],
      [820, 765],
      [180, 765],
    ],
    5: [
      [204, 151],
      [695, 151],
      [853, 460],
      [695, 769],
      [204, 769],
    ],
    6: [
      [211, 134],
      [789, 134],
      [876, 460],
      [789, 786],
      [211, 786],
      [124, 460],
    ],
  };
  const outer = layouts[count]?.map(([x, y]) => ({ x, y })) ?? circle;
  const center = { x: count === 1 ? 252 : count === 5 || count === 3 ? 448 : 500, y: 453 };
  // Swap seats with the player so the other leaders keep their places.
  return ids.map((id, i) => (id === focus ? center : outer[(i || ids.indexOf(focus)) - 1]!));
}

export function relationsPage(
  state: GameState,
  seat: number,
  selected: number,
  filter: CourtFilter | null,
  pick: (id: number) => void,
  toggle: (key: CourtFilter) => void,
  visit: (id: number) => void,
) {
  const courts = courtRelations(state, seat);
  const ids = knownCourts(seat, courts);
  const focus = ids.includes(selected) ? selected : seat;
  const page = el('section', 'fc-spread fc-relations');
  const chart = el('section', 'fc-chart');
  const controls = group('Highlight relationships', 'fc-key');
  const all = action('All ties', 'key-all', () => toggle('all'), 'fc-key-item fc-overview');
  all.setAttribute('aria-pressed', String(filter === 'all'));
  controls.append(all);
  for (const kind of ['alliance', 'friends', 'war', 'truce'] as const) {
    const b = action(legend[kind], 'key-' + kind, () => toggle(kind), 'fc-key-item');
    b.dataset.kind = kind;
    b.setAttribute('aria-pressed', String(filter === kind));
    b.prepend(el('i', 'fc-thread'));
    controls.append(b);
  }
  if (ids.length === 1) {
    controls.removeAttribute('aria-label');
    controls.replaceChildren(el('span', 'fc-eyebrow', seatName(state, seat) + ' · No foreign contacts yet'));
  }
  const map = el('div', 'fc-map');
  const lines = svg('svg', {
    viewBox: '0 0 1000 1000',
    preserveAspectRatio: 'none',
    class: 'fc-lines',
    'aria-hidden': 'true',
  });
  map.append(lines);
  const many = ids.length > 7;
  chart.classList.toggle('is-many', many);
  chart.classList.toggle('is-focused', !filter);
  const pos = tablePositions(ids, focus, !!filter);
  const threads: { a: number; b: number; line: SVGLineElement }[] = [];
  function highlight(id: number) {
    for (const { a, b, line } of threads) line.classList.toggle('is-near', a === id || b === id);
  }
  ids.forEach((id, i) => {
    const p = pos[i];
    for (let j = 0; j < i; j++) {
      const peer = ids[j];
      const { kind } = relation(state, courts, id, peer);
      if (kind === 'peace') continue;
      if (filter ? filter !== 'all' && filter !== kind : id !== focus && peer !== focus) continue;
      const line = svg('line', {
        x1: p.x,
        y1: p.y,
        x2: pos[j].x,
        y2: pos[j].y,
        'data-kind': kind,
        'data-from': i,
        'data-to': j,
        'vector-effect': 'non-scaling-stroke',
      });
      lines.append(line);
      threads.push({ a: id, b: peer, line });
    }
    const pin = action('', 'pin-' + id, () => pick(id), 'fc-pin');
    const name = id === seat ? 'You' : seatName(state, id);
    pin.setAttribute('aria-label', name);
    pin.setAttribute('aria-pressed', String(focus === id));
    pin.classList.toggle('is-far', p.y < 385);
    pin.style.left = p.x / 10 + '%';
    pin.style.top = p.y / 10 + '%';
    pin.append(imageOf(state, id, 'fc-face'), el('span', 'fc-tag', ids.length > 6 ? shortName(name) : name));
    pin.addEventListener('pointerenter', () => highlight(id));
    pin.addEventListener('pointerleave', () => highlight(filter ? -1 : focus));
    pin.addEventListener('focus', () => highlight(id));
    pin.addEventListener('blur', () => highlight(filter ? -1 : focus));
    map.append(pin);
  });
  highlight(filter ? -1 : focus);
  chart.append(
    controls,
    map,
    el(
      'p',
      'fc-caption',
      ids.length === 1
        ? 'Explore to meet other civilizations.'
        : filter && !threads.length
          ? 'No matching ties among the courts you know.'
          : filter
            ? 'Select a leader to see just their ties.'
            : 'Select a leader to see their ties. No string means peace.',
    ),
  );
  const side = el('section', 'fc-detail');
  const head = el('div', 'fc-title');
  const title = el('div');
  title.append(
    el('small', 'fc-eyebrow', focus === seat ? 'Your court' : seatPeople(state, focus)),
    el('h3', '', seatName(state, focus)),
  );
  head.append(imageOf(state, focus, 'fc-face'), title);
  const list = el('div', 'fc-ledger');
  list.dataset.scroll = 'links-' + focus;
  list.setAttribute('aria-live', 'polite');
  for (const id of ids.filter((id) => id !== focus)) {
    const { name, kind, detail } = relation(state, courts, focus, id);
    const row = action('', 'link-' + id, () => pick(id), 'fc-link');
    row.dataset.kind = kind;
    row.append(imageOf(state, id, 'fc-thumb'));
    const who = el('span', 'fc-person', id === seat ? 'You' : seatName(state, id));
    if (detail) who.append(el('small', '', detail));
    const label = el('span', 'fc-state', name);
    label.prepend(el('i', 'fc-thread'));
    row.append(who, label);
    list.append(row);
  }
  const foot = el('div', 'fc-end');
  if (focus !== seat)
    foot.append(action('Visit ' + seatName(state, focus) + ' →', 'visit', () => visit(focus), 'fc-action is-gold'));
  else
    foot.append(
      el(
        'span',
        'fc-caption',
        ids.length === 1
          ? 'No foreign contacts yet'
          : ids.length - 1 + ' foreign ' + (ids.length === 2 ? 'court' : 'courts') + ' met',
      ),
    );
  const warning = courts.find((court) => court.playerId === focus)?.joins;
  side.append(head, list);
  if (warning) side.append(el('p', 'fc-warning', warning));
  side.append(foot);
  page.append(chart, side);
  return page;
}

/** Borrowed views for a town with no painting of its own. */
const skylines = [
  'merchantLeague',
  'aristocracy',
  'theSultanate',
  'republic',
  'imperium',
  'divineMandate',
  'chiefdom',
  'councilOfElders',
  'theCuria',
  'theEstates',
  'priestKing',
  'tyranny',
];

export function townRecords(state: GameState, seat: number) {
  return metTowns(state, seat).map((view) => {
    const town = independentAt(state, view.cityId)!;
    const court = courtOf(town, seat);
    const war = view.peaceTurn !== null;
    const quest = !war && court?.quest;
    const patron = view.patron;
    const reward = quest && !view.envoys && cardBehaviorRule(state, seat, 'firstEnvoyCountsTwice') ? 2 : 1;
    const rivals = view.standings.filter((s) => s.playerId !== seat);
    const best = Math.max(0, ...rivals.map((s) => s.envoys));
    const lead = Math.max(INDEPENDENT_RULES.firstPatronEnvoys, best + 1);
    // A court outside the player's contacts may have envoys here as well.
    // In that case do not reveal how many, or promise a winning number.
    const unknown = patron !== null && patron !== seat && !hasMetSeat(state, seat, patron);
    const race =
      patron === seat
        ? 'You hold patronage. A tie keeps the current patron.'
        : unknown
          ? 'An unknown court holds patronage. You need a clear lead to take it.'
          : lead <= view.envoys
            ? 'You need a clear lead over every other court.'
            : 'You need ' +
              (lead - view.envoys) +
              ' more ' +
              (lead - view.envoys === 1 ? 'envoy' : 'envoys') +
              ' for a clear lead among known courts.';
    return {
      ...view,
      model: town.row,
      war,
      race,
      reward,
      active: !!quest,
      yield: independentDef(town.row).yield,
      skyline:
        townPaintingUrl(town.row) ??
        '/art/splash/governments/' + skylines[town.seat % skylines.length] + '.jpg',
      patronName:
        patron === null
          ? 'No patron'
          : patron === seat
            ? 'You'
            : hasMetSeat(state, seat, patron)
              ? seatName(state, patron)
              : 'Unknown court',
      job: war
        ? 'Quests paused during war'
        : quest
          ? questWords(quest)
          : court?.nextQuestTurn
            ? 'Next quest in ' + turns(Math.max(1, court.nextQuestTurn - state.turn))
            : 'No quest right now',
    };
  });
}

export function townsPage(
  state: GameState,
  seat: number,
  selected: number | null,
  pick: (id: number) => void,
  declare: ((other: number, name: string) => void) | undefined,
  listMode: boolean,
  changeMode: () => void,
  locate?: (id: number) => void,
) {
  const rows = townRecords(state, seat);
  const page = el('section', 'fc-spread fc-towns');
  page.classList.toggle('is-list', listMode);
  const town = rows.find((r) => r.cityId === selected) ?? rows[0];
  if (!town) {
    const card = el('div', 'fc-no-towns');
    card.append(
      el('h3', '', 'No independent towns in sight'),
      el(
        'p',
        '',
        state.independents?.length
          ? 'Discover a town to see its quests, envoys and patron.'
          : 'There are no independent towns in this game.',
      ),
    );
    page.append(card);
    return page;
  }
  const ledger = el('section', 'fc-register');
  const top = el('div', 'fc-counts');
  top.append(el('h3', '', 'Town quests'));
  for (const [n, what] of [
    [rows.filter((r) => r.active).length, 'Open'],
    [rows.reduce((sum, r) => sum + r.envoys, 0), 'Envoys'],
    [rows.filter((r) => r.patron === seat).length, 'Patronages'],
  ] as const) {
    const count = el('span', '');
    const amount = el('b', '', String(n));
    if (what === 'Envoys') amount.prepend(mark(meterMarkDataUri('authority')));
    count.append(amount, what);
    top.append(count);
  }
  top.append(action(listMode ? 'Miniatures' : 'List', 'presentation', changeMode, 'fc-action fc-mode'));
  const heads = el('div', 'fc-columns fc-eyebrow');
  heads.append(el('span', '', 'Town & patron'), el('span', '', 'Your quest'), el('span', '', 'Your envoys'));
  const entries = group('Independent towns', 'fc-entries');
  entries.dataset.scroll = 'towns';
  for (const item of rows) {
    const row = action('', 'town-' + item.cityId, () => pick(item.cityId), 'fc-town fc-columns');
    row.dataset.model = item.model;
    row.setAttribute('aria-pressed', String(item === town));
    const name = el('span', 'fc-town-name');
    const art = el('span', 'fc-town-art');
    art.style.backgroundImage = 'url(' + item.skyline + ')';
    const text = el('span', 'fc-person', item.name);
    const patron = el(
      'small',
      item.patron === seat ? 'fc-gold' : '',
      item.patron === seat ? 'Your patronage' : item.patronName,
    );
    text.append(patron);
    name.append(art, text);
    const task = el('span', 'fc-job' + (item.active ? '' : ' is-waiting'), item.job);
    const envoys = el('b', 'fc-total', String(item.envoys));
    envoys.prepend(mark(meterMarkDataUri('authority')));
    envoys.setAttribute('aria-label', item.envoys + (item.envoys === 1 ? ' envoy' : ' envoys'));
    const reward = el('span', 'fc-pay is-' + item.yield);
    if (item.envoys > 0)
      reward.append('+' + item.envoys * INDEPENDENT_RULES.envoyYield, mark(yieldMarkDataUri(item.yield)));
    envoys.append(reward);
    row.append(name, task, envoys);
    entries.append(row);
  }
  ledger.append(top, heads, entries);
  const note = el(
    'p',
    'fc-caption',
    'Earn an envoy from a quest, a trading post or your religion. Each envoy pays your capital every turn.',
  );
  ledger.append(note);
  if (!listMode && rows.length > 1) {
    const shelves = group('Town shelves', 'fc-shelves');
    const prev = action('‹', 'previous-shelf', () => scrollShelf(-1));
    const next = action('›', 'next-shelf', () => scrollShelf(1));
    prev.setAttribute('aria-label', 'Previous shelf');
    next.setAttribute('aria-label', 'Next shelf');
    shelves.append(prev, el('span', '', rows.length + ' towns'), next);
    ledger.append(shelves);
    function scrollShelf(direction: number) {
      const step = entries.firstElementChild!.getBoundingClientRect().height;
      const fraction = entries.scrollTop / step;
      const current = direction > 0 ? Math.floor(fraction + 0.01) : Math.ceil(fraction - 0.01);
      entries.scrollTop = (current + direction) * step;
    }
  }

  const detail = el('section', 'fc-detail');
  detail.setAttribute('aria-live', 'polite');
  const vista = el('div', 'fc-skyline');
  vista.style.backgroundImage = 'url(' + town.skyline + ')';
  const plaque = el('div', 'fc-plaque');
  plaque.append(
    el('h3', '', town.name),
    el('span', '', town.war ? 'At war' : town.patron === null ? 'No patron' : 'Patron · ' + town.patronName),
  );
  vista.append(plaque);
  const info = el('div', 'fc-info');
  info.dataset.scroll = 'dossier-' + town.cityId;
  const next = el('h4', '', town.active ? 'Current quest' : 'Quests');
  if (town.active) next.append(el('span', 'fc-pay', town.reward === 1 ? '+1 envoy' : '+2 envoys'));
  info.append(next, el('p', 'fc-bonus', town.job));
  const stat = el('h4', '', 'Your envoys · ' + town.envoys);
  const income = el('span', 'fc-pay is-' + town.yield);
  income.append('+' + town.envoys * INDEPENDENT_RULES.envoyYield, mark(yieldMarkDataUri(town.yield)), ' / turn');
  stat.append(income);
  const sources = el(
    'p',
    '',
    town.war
      ? 'Peace returns on turn ' + town.peaceTurn + ' if fighting stops.'
      : town.envoys
        ? capital(town.envoyLine)
        : 'Each envoy gives your capital ' + INDEPENDENT_RULES.envoyYield + ' ' + town.yield + ' per turn.',
  );
  info.append(stat, sources);
  const leader = Math.max(INDEPENDENT_RULES.firstPatronEnvoys, ...town.standings.map((s) => s.envoys));
  for (const entry of town.standings) {
    const line = el('div', 'fc-standing');
    const track = el('span', 'fc-track');
    const bar = el('span');
    bar.style.width = (entry.envoys / leader) * 100 + '%';
    track.append(bar);
    const who = el('span', '', entry.playerId === seat ? 'You' : seatName(state, entry.playerId));
    if (entry.playerId === town.patron) who.className = 'fc-gold';
    line.append(who, track, el('b', '', String(entry.envoys)));
    info.append(line);
  }
  const bonus = el('h4', '', 'Patron bonus');
  const pay = el('p', 'fc-bonus');
  pay.append(yieldTextNodes(town.bonus.join(' ')));
  info.append(bonus, pay, el('p', 'fc-fine', town.race));
  const foot = el('div', 'fc-end');
  if (locate) foot.append(action('Show on map', 'locate', () => locate(town.cityId)));
  if (!town.war && declare) {
    const war = action('Declare war', 'town-war', () => declare(town.seat, town.name), 'fc-action is-danger');
    war.prepend(mark(courtMarkDataUri('war')));
    war.disabled = !!town.warError;
    if (town.warError) war.title = town.warError;
    foot.append(war);
  } else if (town.war) foot.append(el('span', 'fc-caption', 'Quests resume at peace.'));
  detail.append(vista, info, foot);
  page.append(ledger, detail);
  return page;
}

/** The pact occupies the same paper as a trade, without changing a single
 * term of that court's trade draft. Only explicit signatures issue commands. */
export function pactTable(
  state: GameState,
  seat: number,
  id: number,
  selected: AllianceType | null,
  reply: string | null,
  select: (type: AllianceType) => void,
  send: (ask: PactAsk) => void,
  answer: (accept: boolean) => void,
  back: () => void,
) {
  const view = pactView(state, seat, id);
  const pact = pactBetween(state, seat, id);
  const pending = pactProposal(state, id, seat) ?? pactProposal(state, seat, id);
  const incoming = !!view.theirs;
  const table = el('section', 'dp-table fc-pacts');
  table.setAttribute('aria-label', view.title);
  const head = el('div', 'dp-table-top');
  const title = incoming
    ? 'Invitation from ' + seatName(state, id)
    : view.ours
      ? 'Awaiting a reply'
      : pact
        ? 'Friendship & alliances'
        : 'Declare friendship';
  head.append(el('p', 'dp-ribbon', title));
  const mid = el('div', 'dp-mid');
  const paper = el('div', 'dp-paper');
  const terms = el('div', 'fc-contract');
  terms.setAttribute('aria-live', 'polite');
  const sign = el('div', 'fc-sign');
  sign.append(action('← Trade offer', 'trade-back', back));
  const rule = (text: string, cls = '') => {
    const p = el('p', cls);
    p.append(yieldTextNodes(text));
    terms.append(p);
  };
  const primary = (label: string, run: () => void, reason: string | null = null) => {
    const b = action(label, 'sign', run, 'fc-action is-gold');
    if (reason) {
      b.disabled = true;
      rule(reason, 'fc-reason');
    }
    sign.append(b);
  };
  if (!pact) {
    terms.append(el('h3', '', 'Friendship · ' + turns(RULES.pacts.friendshipTurns)));
    rule('Open borders in both directions. Neither side can declare war on the other.');
    rule(
      'Alliances unlock after ' +
        turns(RULES.pacts.turnsBeforeAlliance) +
        ' of friendship. The pact renews unless either side gives notice.',
      'fc-note',
    );
    if (!pending) primary('Propose friendship', () => send('friendship'), view.friendBlocked);
  } else {
    const type =
      pending?.ask ??
      selected ??
      pact.alliance ??
      view.alliances.find((a) => !a.blocked)?.type ??
      view.alliances[0].type;
    const row = view.alliances.find((a) => a.type === type)!;
    if (!pending) {
      const choices = group('Compare alliances', 'fc-options');
      for (const item of view.alliances) {
        const b = action(capital(item.type), 'alliance-' + item.type, () => select(item.type), 'fc-choice');
        b.prepend(mark(marks[item.type]));
        b.setAttribute('aria-pressed', String(item === row));
        if (item.held) b.append(' ✓');
        choices.append(b);
      }
      terms.append(choices, el('h3', 'fc-alliance-title', row.name));
    } else terms.append(el('h3', '', row.name));
    rule(row.rule);
    rule(row.today, 'fc-gain');
    if (pending && pact.alliance && !row.held) rule('Replaces your ' + ALLIANCE_NAME[pact.alliance] + '.', 'fc-note');
    if (!pending) {
      const timing = allianceTurn(pact) - state.turn;
      const error =
        timing > 0 && !pact.notice
          ? 'Available on turn ' + allianceTurn(pact) + ' · ' + turns(timing) + ' left'
          : row.blocked;
      if (!row.held) {
        if (pact.alliance && !error) rule('Replaces your ' + ALLIANCE_NAME[pact.alliance] + '.', 'fc-note');
        primary('Propose ' + ALLIANCE_NAME[row.type], () => send(row.type), error);
      }
    }
    rule(
      pact.notice
        ? view.standing
        : (pact.alliance ? capital(ALLIANCE_NAME[pact.alliance]) : 'Friendship') +
            ' renews after turn ' +
            pact.untilTurn +
            '.',
      'fc-note',
    );
  }
  if (pending) {
    rule((incoming ? 'Reply by turn ' : 'Offer expires after turn ') + pending.untilTurn + '.', 'fc-note');
    if (incoming) {
      sign.append(action('Decline', 'decline', () => answer(false)));
      primary('Accept', () => answer(true), answerPactError(state, seat, id, true));
    }
  }
  if (reply) rule(reply, 'fc-reply');
  paper.append(terms);
  mid.append(paper, sign);
  table.append(head, mid);
  return table;
}

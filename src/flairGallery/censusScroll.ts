/**
 * **The census scroll** (`src/ui/censusSheet.ts`): the scroll that unrolls over
 * the board, with its decorated rods and edges, the painted head for each kind
 * of census, and the historian's lines. Drawn by the builders the game uses
 * (`censusScrollFrame`, `censusPageNodes`, `censusPage`), over a sample world
 * of six empires, so a change to the scroll shows here as it shows in the game.
 *
 * The controls choose the kind of census, the reader's place and a tie, so
 * each of the historian's lines can be seen; "Unroll" plays the opening again.
 */

import { CENSUS_STATS, type CensusStat, censusTriumphIds } from '../sim/census';
import type { CensusRecord, GameState } from '../sim/state';
import { censusPage, censusPageNodes, censusScrollFrame } from '../ui/censusSheet';
import { block, checkbox, controls, element, select } from './sheet';

/** Six sample empires, their capitals, and whether the reader (seat 2) has seen each. */
const SEATS = [
  { leader: 'mansaMusa', color: '#e6c419', secondary: '#27306e', capital: 'Niani', seen: true },
  { leader: 'qinShiHuang', color: '#a83224', secondary: '#1c1a1a', capital: 'Xianyang', seen: false },
  { leader: 'sejongTheGreat', color: '#25346b', secondary: '#f3f1ea', capital: 'Hanseong', seen: true },
  { leader: 'pachacuti', color: '#8b2635', secondary: '#e0b21a', capital: 'Cusco', seen: false },
  { leader: 'justinian', color: '#5a1e4a', secondary: '#d9b23c', capital: 'Constantinople', seen: true },
  { leader: 'cyrusTheGreat', color: '#0f7c8c', secondary: '#dcae3a', capital: 'Pasargadae', seen: false },
] as const;

/** The reader's seat. */
const READER = 2;

/** The sample figures, highest first, and the seats in the order the clerks found them. */
const FIGURES = [5779, 1250, 675, 448, 361, 185];
const ORDER = [0, 1, 2, 3, 4, 5];

/** The world age the sample's Triumph was paid in, so the scroll shows a scaled figure. */
const SAMPLE_WORLD_AGE = 3;

/**
 * A sample world just big enough for `censusPage`. The leader carries the
 * census's Triumph for this turn, as the phase would have written it, because
 * the scroll prints the renown from that record.
 */
function sampleState(record: CensusRecord): GameState {
  const width = SEATS.length;
  const triumphs = censusTriumphIds().map((id) => ({ id, turn: record.turn, worldAge: SAMPLE_WORLD_AGE }));
  return {
    players: SEATS.map((seat, id) => ({
      id,
      name: seat.leader,
      leader: seat.leader,
      color: seat.color,
      secondary: seat.secondary,
      triumphs: id === record.leaderId ? triumphs : [],
    })),
    cities: SEATS.map((seat, id) => ({ id: 100 + id, ownerId: id, name: seat.capital, col: id, row: 0 })),
    map: { width, height: 1, wrapX: true, tiles: SEATS.map((_, col) => ({ col, row: 0 })) },
    visibility: SEATS.map((_, viewer) => SEATS.map((seat, col) => (viewer === READER && (seat.seen || col === READER) ? 1 : 0))),
    census: { nextTurn: 140, taken: [...Array.from({ length: 7 }, (_, at) => ({ ...record, turn: 10 + at * 15 })), record] },
  } as unknown as GameState;
}

export function drawCensusScroll(into: HTMLElement): void {
  const page = block(
    into,
    'The census scroll · src/ui/censusSheet.ts',
    'A census, as a scroll over the dimmed board: lapis rods with gilt rules and a line of stars, moons and suns, a sun finial and a moon finial, lapis edges with gilt stars down the paper, the ribbon’s edge strip under the painted head, and gilt corner flourishes round the ranking. It unrolls downward from the upper rod once on opening; with reduced motion it is open at once. The historian’s lines carry no Flavour label, by the user’s ruling of 2026-11-27.',
  );
  const knobs = controls(page);
  const stage = element('div', 'census-overlay census-gallery-stage');
  stage.style.position = 'relative';
  stage.style.height = '760px';
  stage.style.animation = 'none';
  const button = element('button', undefined, 'Close the book');
  button.type = 'button';
  const frame = censusScrollFrame(button);
  stage.append(frame.scroll);

  let stat: CensusStat = 'culture';
  let place: number | null = null;
  let tie = false;

  function draw(unroll: boolean): void {
    const order = [...ORDER];
    if (place !== null) {
      order.splice(order.indexOf(READER), 1);
      order.splice(place, 0, READER);
    }
    const figures = [...FIGURES];
    const at = order.indexOf(READER);
    if (tie) {
      const pair = at === 0 ? 1 : at;
      figures[pair] = figures[pair - 1]!;
    }
    const record: CensusRecord = {
      turn: 125,
      stat,
      rows: order.map((playerId, index) => ({ playerId, figure: figures[index]! })),
      leaderId: figures[0]! > 0 ? order[0]! : null,
      taker: 'Gajah Mada',
    };
    const reading = censusPage(sampleState(record), READER, record);
    if (reading === null) return;
    frame.body.replaceChildren(...censusPageNodes(reading));
    frame.scroll.style.setProperty('--census-h', `${frame.paper.scrollHeight}px`);
    frame.scroll.style.setProperty('--census-end', `${frame.end.offsetHeight}px`);
    frame.scroll.classList.remove('is-unrolling');
    if (!unroll) return;
    void frame.scroll.offsetHeight;
    frame.scroll.classList.add('is-unrolling');
  }

  select(knobs, 'kind', CENSUS_STATS.map((id) => [id, id] as const), stat, (value) => {
    stat = value as CensusStat;
    draw(false);
  });
  select(
    knobs,
    'your place',
    [
      ['', 'as it was (third)'],
      ['0', 'first'],
      ['1', 'second'],
      ['5', 'last'],
    ],
    '',
    (value) => {
      place = value === '' ? null : Number(value);
      draw(false);
    },
  );
  checkbox(knobs, 'a tie with the row above', tie, (on) => {
    tie = on;
    draw(false);
  });
  const replay = element('button', undefined, 'Unroll');
  replay.type = 'button';
  replay.addEventListener('click', () => draw(true));
  knobs.append(replay);
  button.addEventListener('click', () => draw(true));

  page.append(stage);
  draw(true);
}

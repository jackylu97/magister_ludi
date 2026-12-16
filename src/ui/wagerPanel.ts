/**
 * **One wager, as a panel**: the shared part of the offer page (`wagerOffer.ts`)
 * and the Abacus page (`abacusScreen.ts`).
 *
 * The approved design of 2026-11-27 (`docs/flags.md`, "Victory page and wagers:
 * approved for the build"; the design page is
 * `~/code/webciv-review/victory-mock/victory-final.html`). A panel has, from the
 * left:
 * - the wager's small painting in an arched window, its name and the seat's own
 *   figure, large. Resting on the name, or focusing it, opens a card: what
 *   counts toward the wager, when it is read, and the main parts of the figure
 *   when the simulation can give them (`wagerParts`);
 * - one flat cobalt bar, with a white fill from its start to the seat's own
 *   figure where the page shows it;
 * - three gold milestone ticks with large figures, and the beads each pays as
 *   round beads in a tray, in the 3D abacus's own colours;
 * - under the bar, a labelled marker for each leader who has claimed this
 *   wager, at that leader's figure now: "<leader> · <milestone figure>" (the
 *   user: "no need for 'claims'"). Nobody else shows on a track.
 *
 * The frame is the arcane one the user asked for ("maybe lean into the arcane
 * angle here"): a double gilt rule and star-set corners. The chosen panel has
 * the richest frame, with a row of small stars along its top and foot and a sun
 * and a moon at its ends. A closed panel is plain. The stars, the sun and the
 * moon are the card corners' own marks (`orderFaceMarks.ts`), the ones the
 * Census scroll and the Rites tab draw, so the three screens are one family.
 *
 * The half that can be quietly wrong is pure and above the DOM: where a figure
 * sits on the track (`trackScale`), which leaders show and on which row
 * (`trackMarkers`), and the panel as data (`wagerPanels`). The test suite has no
 * jsdom, so those are what it checks (`test/ui/wagerPanel.test.ts`).
 */

import './wagerPages.css';

import { heraldryFor, heraldryMarkDataUri } from '../art/heraldryMarks';
import { leaderBannerInk } from '../art/leaderBanners';
import { orderFaceMarkUri } from '../art/orderFaceMarks';
import { seatInks } from '../art/seatInks';
import { type BeadFamily } from '../sim/beadData';
import { countedLuxuries } from '../sim/cities';
import { ledgerBagOfEmpire } from '../sim/ledgerFold';
import { seatName } from '../sim/leaderData';
import { readEmpire } from '../sim/readings';
import { CITY_YIELD_KEYS, resourceDef } from '../sim/resourceData';
import { explainScore, explainStandingArmy } from '../sim/score';
import { citiesOf, playerById, type GameState } from '../sim/state';
import {
  MILESTONE_RULES,
  type WagerMark,
  type WagerMetric,
  wagerMetricIsCounted,
} from '../sim/wagerMilestoneData';
import { milestoneOffer, routeYieldSum, wagerClaims, type WagerClaim } from '../sim/wagerMilestones';
import { abacusBeadInk } from './abacusFamilies';
import { element } from './dom';
import { YIELD_NAME, eraNumeralWord } from './figures';
import { shownAge } from './topBar';
import { standingsParts } from './victoryScreen';
import { WAGER_COUNTS_WORDS, WAGER_PAGE_WORDS, WAGER_WHEN_WORDS, ageOnePassedLine, hermesLine } from './wagerWords';
import { wagerPaintingUrl } from './wagerPaintings';

// --- figures ----------------------------------------------------------------

/** "1,900": a wager's figure in full, with no "1.9k" (the marks must read exactly). */
export function wagerFigure(value: number): string {
  const whole = Math.round(value);
  const sign = whole < 0 ? '-' : '';
  return sign + String(Math.abs(whole)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * "Age III · turn 142 · 18 turns left": the line under both pages' titles. The
 * age is the one the top bar prints (`shownAge`), and the turns left show only
 * while the age's countdown runs.
 */
export function wagerHeadLine(state: GameState): string {
  const shown = shownAge(state);
  const parts = [`Age ${eraNumeralWord(shown.age)}`, `turn ${state.turn}`];
  const left = shown.countdown?.turnsLeft ?? 0;
  if (left > 0) parts.push(left === 1 ? '1 turn left' : `${left} turns left`);
  return parts.join(' · ');
}

// --- the track --------------------------------------------------------------

/** Where figures sit on a track, as percentages of its length. */
export interface TrackScale {
  /** The figure at the track's start: nought, or a labelled floor. */
  floor: number;
  /** The figure at the track's end. */
  top: number;
  /** A figure's place, from 0 to 100, held to the track. */
  at(value: number): number;
}

/** How far past the far milestone the track runs. */
const TRACK_HEADROOM = 1.1;
/** How much room is left under the lowest figure when the track starts above nought. */
const FLOOR_ROOM = 0.15;
/** The track starts at nought unless the floor would be at least this share of the near milestone. */
const FLOOR_FROM = 0.25;

/**
 * **The track's scale.** It starts at nought unless the figures shown and the
 * near milestone are all far from nought, so the milestones would crowd at the
 * far end; it then starts at a floor a little under the lowest of them, rounded
 * down to a plain figure, and the page labels that floor. The approved design's
 * rule.
 */
export function trackScale(marks: readonly number[], shown: readonly number[]): TrackScale {
  const near = marks[0] ?? 0;
  const far = marks[marks.length - 1] ?? 1;
  const top = Math.max(1, far * TRACK_HEADROOM);
  const lowest = Math.min(near, ...shown.filter((value) => Number.isFinite(value)));
  const room = lowest - (far - lowest) * FLOOR_ROOM;
  let floor = 0;
  if (room >= near * FLOOR_FROM && room > 0) {
    const step = Math.max(1, 10 ** (Math.round(Math.log10(top)) - 1));
    floor = Math.floor(room / step) * step;
  }
  const span = Math.max(1e-9, top - floor);
  return {
    floor,
    top,
    at: (value) => Math.round((Math.max(0, Math.min(value, top) - floor) / span) * 10000) / 100,
  };
}

/** One claimant on a track, before it is placed. */
interface TrackClaimant {
  playerId: number;
  name: string;
  ink: string;
  you: boolean;
  now: number;
  figure: number;
}

/** One marker under a track: a leader who claimed this wager, where it stands now. */
export interface TrackMarker {
  playerId: number;
  name: string;
  /** The seat's banner colour, for the marker's dot and stem. */
  ink: string;
  you: boolean;
  /** Where the leader's figure is now, from 0 to 100. */
  at: number;
  /** "Sejong · 60": the leader's name and the milestone it claimed. */
  label: string;
  figure: string;
  /** Which of the two rows under the bar, so two near markers do not overlap. */
  row: 0 | 1;
  /** Near the track's end the label hangs to the left of its dot. */
  right: boolean;
}

/** Two markers closer than this share of the track go on different rows. */
const MARKER_ROOM_LARGE = 30;
const MARKER_ROOM_SMALL = 60;
/** Past this point a label hangs to the left of its dot. */
const MARKER_RIGHT_FROM = 68;

/**
 * **Who shows on a track, and where.** Only a leader who has claimed this wager
 * shows, which is the user's ruling ("indicators should only appear for those
 * who have chosen the milestone"). Sorted along the track, each on the first
 * row with room, so labels do not overlap. On a small panel two markers always
 * alternate rows.
 */
export function trackMarkers(claimants: readonly TrackClaimant[], scale: TrackScale, small: boolean): TrackMarker[] {
  const placed = claimants
    .map((claimant) => ({ claimant, at: scale.at(claimant.now) }))
    .sort((a, b) => a.at - b.at || a.claimant.playerId - b.claimant.playerId);
  const room = small ? MARKER_ROOM_SMALL : MARKER_ROOM_LARGE;
  let last = -Infinity;
  return placed.map(({ claimant, at }, index) => {
    let row: 0 | 1 = at - last >= room ? 0 : 1;
    if (small && placed.length > 1) row = (index % 2) as 0 | 1;
    if (row === 0) last = at;
    const figure = wagerFigure(claimant.figure);
    return {
      playerId: claimant.playerId,
      name: claimant.name,
      ink: claimant.ink,
      you: claimant.you,
      at,
      label: `${claimant.name} · ${figure}`,
      figure,
      row,
      right: at > MARKER_RIGHT_FROM,
    };
  });
}

// --- the card ---------------------------------------------------------------

/** One part of a seat's figure, for the hover card. */
export interface WagerPart {
  label: string;
  value: number;
}

/** "Food": a yield's name with a capital. */
function yieldLabel(key: (typeof CITY_YIELD_KEYS)[number]): string {
  const word = YIELD_NAME[key];
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** The most towns the population card lists by name before it sums the rest. */
const PART_TOWNS = 4;

/**
 * **The main parts of a seat's figure**, from the simulation's own readings,
 * or null when the simulation keeps only the total (the four counted wagers and
 * the improved hexes). The parts add up to `wagerMetricNow` for the same seat
 * and turn (`test/ui/wagerPanel.test.ts` checks every wager).
 */
export function wagerParts(state: GameState, playerId: number, metric: WagerMetric): WagerPart[] | null {
  switch (metric) {
    case 'score':
      return standingsParts(explainScore(state, playerId))
        .filter((part) => part.value !== 0)
        .map((part) => ({ label: part.name, value: part.value }));
    case 'sixYields': {
      const totals = readEmpire(state, playerId).totals;
      return CITY_YIELD_KEYS.map((key) => ({ label: yieldLabel(key), value: totals[key] }));
    }
    case 'population': {
      const towns = citiesOf(state, playerId)
        .map((city) => ({ label: city.name, value: city.population }))
        .sort((a, b) => b.value - a.value);
      if (towns.length <= PART_TOWNS + 1) return towns;
      const rest = towns.slice(PART_TOWNS).reduce((sum, town) => sum + town.value, 0);
      return [...towns.slice(0, PART_TOWNS), { label: 'Other towns', value: rest }];
    }
    case 'cityProduction': {
      let best: WagerPart | null = null;
      for (const town of readEmpire(state, playerId).towns) {
        if (best === null || town.total.production > best.value) best = { label: town.city.name, value: town.total.production };
      }
      return best === null || best.value <= 0 ? null : [best];
    }
    case 'luxuries':
      return countedLuxuries(state, playerId).map((id) => ({ label: resourceDef(id).name, value: 1 }));
    case 'routeYields': {
      const sum = routeYieldSum(state, playerId);
      return CITY_YIELD_KEYS.filter((key) => sum[key] !== 0).map((key) => ({ label: yieldLabel(key), value: sum[key] }));
    }
    case 'peopleYields': {
      const people = ledgerBagOfEmpire(state, playerId).people;
      return CITY_YIELD_KEYS.filter((key) => people[key] !== 0).map((key) => ({ label: yieldLabel(key), value: people[key] }));
    }
    case 'armyStrength': {
      const parts = { base: 0, rank: 0, card: 0 };
      for (const line of explainStandingArmy(state, playerId)) parts[line.part] += line.amount;
      return [
        { label: 'Base strength', value: parts.base },
        { label: 'Ranks', value: parts.rank },
        { label: 'Card bonuses', value: parts.card },
      ].filter((part) => part.value !== 0);
    }
    case 'scienceCulture':
    case 'faithGold':
    case 'purchases':
    case 'buildings':
    case 'improvements':
      return null;
  }
}

/** The hover card's words and figures. */
export interface WagerCard {
  name: string;
  counts: string;
  when: string;
  /** The parts of the figure, or null when the simulation keeps only the total. */
  parts: WagerPart[] | null;
  total: number;
}

// --- the panel as data ------------------------------------------------------

/** One milestone tick on a track. */
export interface TrackMilestone {
  mark: WagerMark;
  figure: number;
  text: string;
  /** The beads it pays. */
  beads: number;
  at: number;
  /** The seat's chosen or claimed milestone. */
  mine: boolean;
  /** Its tray is empty: its bead was taken (the first age), or another milestone was claimed. */
  off: boolean;
}

/** How a panel is dressed: the chosen wager's rich frame, the plain one, or closed. */
export type PanelDress = 'chosen' | 'plain' | 'closed';
/** Where the seat's claim stands: still open, reached, or lost when the age closed. */
export type PanelOutcome = 'open' | 'kept' | 'lost';

export interface WagerPanelModel {
  metric: WagerMetric;
  /** The wager's place in the age's offer, which the claim command names. */
  index: number;
  name: string;
  picture: string;
  /** The prize beads' colour, the abacus's own for the wager's family. */
  beadInk: string;
  size: 'large' | 'small';
  dress: PanelDress;
  outcome: PanelOutcome;
  /** The seat's own figure. */
  now: number;
  nowText: string;
  /** The track's labelled start, or null when it starts at nought. */
  floorText: string | null;
  /** Where the white fill ends, or null when this page does not show it. */
  fill: number | null;
  milestones: TrackMilestone[];
  markers: TrackMarker[];
  /** The line under the figure: the first age's count, the claim kept or lost. */
  note: string;
  /** Whether the milestones can be pressed. */
  pressable: boolean;
  /** The milestones are close together, so their figures stand over their trays. */
  tight: boolean;
  card: WagerCard;
}

/** Which page a panel is for: the offer, where the seat chooses, or the Abacus. */
export type PanelPage = 'offer' | 'abacus';

/** Milestones closer than this share of the track stack their figure over the tray. */
const TIGHT_GAP = 21;

/** What the reading of the panels needs that is not in the state. */
export interface PanelOptions {
  page: PanelPage;
  /** On the offer page, the wager the seat has pressed but not confirmed. */
  selected?: { index: number } | null;
}

/** The seat's banner colour, or a neutral ink for a seat with none. */
function seatInk(state: GameState, playerId: number): string {
  const inks = seatInks(playerById(state, playerId));
  return inks.primary === '' ? '#8d8690' : inks.primary;
}

/**
 * **The age's wager panels for one seat, on one page**, as data. Empty when the
 * game has no calibrated wagers.
 *
 * - The offer page: every wager is large and shows the seat's own fill, since
 *   the seat is choosing. The pressed milestone dresses its panel as chosen.
 *   Once the seat has claimed, the claimed panel is chosen and the others close.
 * - The Abacus page: the claimed wager is large, with the seat's fill and
 *   marker; the others are small and show only the leaders who claimed them.
 *   Before the seat claims, all three are small and none shows its fill.
 * - The first age has one panel, the score, which every seat has: its fill
 *   shows on both pages, and a milestone already passed has an empty tray.
 */
export function wagerPanels(state: GameState, seat: number, options: PanelOptions): WagerPanelModel[] {
  const offer = milestoneOffer(state, seat);
  if (!offer) return [];
  const ageOne = offer.age === 1;
  const pick = offer.pick ?? null;
  const claims = wagerClaims(state);
  const open = offer.closed === undefined;
  return offer.options.map((option, index) => {
    const metric = option.metric;
    const claimed = pick !== null && pick.metric === metric ? pick : null;
    const claimedHere = claimed !== null;
    const selectedHere = !pick && options.page === 'offer' && options.selected?.index === index;
    const showFill = ageOne || options.page === 'offer' || claimedHere;

    // Who shows on the track: every leader who claimed this wager. On the offer
    // page the seat's pressed milestone shows too, before it is confirmed.
    const claimants: TrackClaimant[] = claims
      .filter((claim: WagerClaim) => claim.metric === metric)
      .map((claim) => ({
        playerId: claim.playerId,
        name: seatName(state, claim.playerId),
        ink: seatInk(state, claim.playerId),
        you: claim.playerId === seat,
        now: claim.now,
        figure: claim.figure,
      }));
    if (selectedHere) {
      // The pressed wager shows the seat against the next mark it has not passed.
      const next = option.marks.find((value) => option.now < value) ?? option.marks[2];
      claimants.push({ playerId: seat, name: seatName(state, seat), ink: seatInk(state, seat), you: true, now: option.now, figure: next });
    }

    const scale = trackScale(option.marks, [...(showFill ? [option.now] : []), ...claimants.map((claimant) => claimant.now)]);
    const size: 'large' | 'small' = ageOne || options.page === 'offer' || claimedHere ? 'large' : 'small';
    const reachedMarks = new Set(offer.reached.map((entry) => entry.mark));
    // A claimed wager pays a bead at each mark, as the first age's score does.
    // It is kept when all three are passed, and lost when the age closes on none.
    const passed = ageOne || claimedHere ? reachedMarks.size : 0;
    const outcome: PanelOutcome = ageOne ? 'open' : claimedHere && passed === 3 ? 'kept' : claimedHere && !open && passed === 0 ? 'lost' : 'open';
    const dress: PanelDress = claimedHere || selectedHere
      ? 'chosen'
      : pick !== null && options.page === 'offer'
        ? 'closed'
        : 'plain';
    const milestones: TrackMilestone[] = option.marks.map((value, at) => {
      const mark = at as WagerMark;
      return {
        mark,
        figure: value,
        text: wagerFigure(value),
        beads: 1,
        at: scale.at(value),
        mine: !ageOne && (claimedHere || selectedHere),
        // A tray empties when its beads are gone: taken in the first age, on
        // the rod once a claim is kept, back with Hermes once it is lost, and
        // on every milestone but the claimed one once a claim is made.
        off: (ageOne || claimedHere) && (reachedMarks.has(mark) || (claimedHere && !open)),
      };
    });
    const gaps = milestones.slice(1).map((entry, at) => entry.at - milestones[at]!.at);
    let note = '';
    if (ageOne) note = ageOnePassedLine(reachedMarks.size);
    else if (outcome === 'kept') {
      const turn = offer.reached.find((entry) => entry.mark === 2)?.turn ?? state.turn;
      note = `${WAGER_PAGE_WORDS.reached.replace('{turn}', String(turn))} ${hermesLine('kept', offer.age, seat)}`;
    } else if (outcome === 'lost') note = `${WAGER_PAGE_WORDS.ageClosed} ${hermesLine('lost', offer.age, seat)}`;
    else if (claimedHere) note = ageOnePassedLine(passed);

    return {
      metric,
      index,
      name: option.name,
      picture: wagerPaintingUrl(metric),
      beadInk: abacusBeadInk(MILESTONE_RULES.families[metric] as BeadFamily),
      size,
      dress,
      outcome,
      now: option.now,
      nowText: wagerFigure(option.now),
      floorText: scale.floor > 0 ? `${WAGER_PAGE_WORDS.floor} ${wagerFigure(scale.floor)}` : null,
      fill: showFill ? scale.at(option.now) : null,
      milestones,
      markers: trackMarkers(claimants, scale, size === 'small'),
      note,
      pressable: options.page === 'offer' && !ageOne && pick === null && open,
      tight: size === 'large' && gaps.some((gap) => gap < TIGHT_GAP),
      card: {
        name: option.name,
        counts: WAGER_COUNTS_WORDS[metric],
        when: wagerMetricIsCounted(metric) ? WAGER_WHEN_WORDS.counted : WAGER_WHEN_WORDS.now,
        parts: open ? wagerParts(state, seat, metric) : null,
        total: option.now,
      },
    };
  });
}

// --- the drawing -------------------------------------------------------------

/** The game's banner shape, on its 64 by 80 grid (`src/art/leaderBanners.ts`). */
const PENNANT_PATH = 'M3 2H61V65L32 79L3 65Z';
const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * A seat's banner mark: the game's banner shape in the seat's colour, with its
 * charge on it, as the Standings hang over each seat (`victoryScreen.ts`).
 */
export function seatBannerNode(state: GameState, playerId: number): HTMLElement {
  const holder = element('span', 'wp-banner');
  holder.setAttribute('aria-hidden', 'true');
  const player = playerById(state, playerId);
  const inks = seatInks(player);
  const ink = leaderBannerInk(player?.leader, inks.primary, inks.secondary);
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 80');
  const field = document.createElementNS(SVG_NS, 'path');
  field.setAttribute('d', PENNANT_PATH);
  field.setAttribute('fill', inks.primary === '' ? '#56505a' : inks.primary);
  const mark = document.createElementNS(SVG_NS, 'image');
  mark.setAttribute('href', heraldryMarkDataUri(heraldryFor(playerId, player?.charge, player?.leader), ink));
  mark.setAttribute('x', '6');
  mark.setAttribute('y', '8');
  mark.setAttribute('width', '52');
  mark.setAttribute('height', '52');
  svg.append(field, mark);
  holder.append(svg);
  return holder;
}

/**
 * Hands the card corners' own marks to a page's stylesheet as masks, so the
 * stars, the sun and the moon take the gilt (the Census scroll's way).
 */
export function setOrnamentMarks(root: HTMLElement): void {
  root.style.setProperty('--plate-star', `url("${orderFaceMarkUri('star')}")`);
  root.style.setProperty('--plate-sun', `url("${orderFaceMarkUri('sun')}")`);
  root.style.setProperty('--plate-moon', `url("${orderFaceMarkUri('moon')}")`);
}

/** A tray of round prize beads. */
function trayNode(beads: number, ink: string): HTMLElement {
  const tray = element('span', 'wp-tray');
  for (let i = 0; i < beads; i++) {
    const bead = element('i', 'wp-bead');
    bead.style.setProperty('--bc', ink);
    tray.append(bead);
  }
  return tray;
}

/** The hover card: what counts, when it is read, and the parts of the figure. */
function cardNode(card: WagerCard, id: string): HTMLElement {
  const box = element('div', 'wp-card');
  box.id = id;
  box.setAttribute('role', 'tooltip');
  box.append(element('b', 'wp-card-name', card.name), element('p', undefined, card.counts), element('p', undefined, card.when));
  if (card.parts !== null && card.parts.length > 0) {
    const list = element('dl', 'wp-card-parts');
    for (const part of card.parts) list.append(element('dt', undefined, part.label), element('dd', undefined, wagerFigure(part.value)));
    list.append(element('dt', 'is-total', WAGER_PAGE_WORDS.total), element('dd', 'is-total', wagerFigure(card.total)));
    box.append(list);
  }
  return box;
}

/** What a panel's milestones do when pressed. */
export interface PanelHandlers {
  onPick?: (index: number) => void;
}

/** A panel's four star-set corners and, on the chosen panel, its sun and moon. */
function ornamentNodes(): HTMLElement[] {
  const nodes = ['is-a', 'is-b', 'is-c', 'is-d'].map((corner) => element('i', `wp-cn ${corner}`));
  nodes.push(element('i', 'wp-sun'), element('i', 'wp-moon'));
  for (const node of nodes) node.setAttribute('aria-hidden', 'true');
  return nodes;
}

/** The room kept between two claimants' labels on one row, in pixels. */
const LABEL_GAP_PX = 10;

/**
 * **Moves claimants' labels apart where they would overlap.** `trackMarkers`
 * puts near claimants on two rows, but three or more leaders can stand at
 * almost one figure (early in an age most stand near nought). On each row the
 * labels are taken in order along the track, and a label that would run into
 * the one before it moves along until it clears it; the dot stays at the
 * leader's figure. Run once the panels are laid out, since it measures them.
 */
export function spreadClaimLabels(root: HTMLElement): void {
  for (const track of root.querySelectorAll<HTMLElement>('.wp-track')) {
    const claims = [...track.querySelectorAll<HTMLElement>('.wp-claim')];
    for (const row of ['0', '1']) {
      const onRow = claims.filter((claim) => claim.style.getPropertyValue('--r') === row);
      const labels = onRow
        .map((claim) => ({ claim, label: claim.querySelector<HTMLElement>('.wp-claim-label') }))
        .filter((entry): entry is { claim: HTMLElement; label: HTMLElement } => entry.label !== null);
      // Left-hanging labels from the left; right-hanging ones from the right.
      const ahead = labels.filter((entry) => !entry.claim.classList.contains('is-right'));
      let edge = -Infinity;
      for (const { label } of ahead.sort((a, b) => a.label.getBoundingClientRect().left - b.label.getBoundingClientRect().left)) {
        const box = label.getBoundingClientRect();
        if (box.left < edge + LABEL_GAP_PX) label.style.marginLeft = `${edge + LABEL_GAP_PX - box.left}px`;
        edge = label.getBoundingClientRect().right;
      }
      const behind = labels.filter((entry) => entry.claim.classList.contains('is-right'));
      let wall = Infinity;
      for (const { label } of behind.sort((a, b) => b.label.getBoundingClientRect().right - a.label.getBoundingClientRect().right)) {
        const box = label.getBoundingClientRect();
        if (box.right > wall - LABEL_GAP_PX) label.style.marginRight = `${box.right - wall + LABEL_GAP_PX}px`;
        wall = label.getBoundingClientRect().left;
      }
    }
  }
}

/** Draws one panel from its model. */
export function drawWagerPanel(model: WagerPanelModel, handlers: PanelHandlers = {}, keyPrefix = 'wp'): HTMLElement {
  const classes = ['wp', `is-${model.size}`, `is-${model.dress}`, `is-${model.outcome}`];
  if (model.tight) classes.push('is-tight');
  const panel = element('section', classes.join(' '));
  panel.dataset.index = String(model.index);
  panel.dataset.metric = model.metric;
  panel.setAttribute('aria-label', model.name);
  panel.append(...ornamentNodes());

  const id = element('div', 'wp-id');
  id.tabIndex = 0;
  const cardId = `${keyPrefix}-card-${model.metric}`;
  id.setAttribute('aria-describedby', cardId);
  const art = element('span', 'wp-art');
  art.style.backgroundImage = `url("${model.picture}")`;
  art.setAttribute('aria-hidden', 'true');
  const words = element('div', 'wp-words');
  words.append(element('h3', 'wp-name', model.name));
  const you = element('span', 'wp-you');
  you.append(element('small', undefined, WAGER_PAGE_WORDS.youHave), element('b', undefined, model.nowText));
  words.append(you);
  if (model.note !== '') words.append(element('span', 'wp-note', model.note));
  id.append(art, words, cardNode(model.card, cardId));
  panel.append(id);
  panel.append(element('span', 'wp-shutnote', WAGER_PAGE_WORDS.closed));

  const track = element('div', 'wp-track');
  track.append(element('div', 'wp-bar'));
  if (model.floorText !== null) track.append(element('span', 'wp-floor', model.floorText));
  if (model.fill !== null) {
    const fill = element('i', 'wp-fill');
    fill.style.setProperty('--p', String(model.fill));
    const tag = element('span', 'wp-nowtag', model.nowText);
    tag.style.setProperty('--p', String(model.fill));
    track.append(fill, tag);
  }
  for (const milestone of model.milestones) {
    const button = element('button', `wp-ms${milestone.mine ? ' is-mine' : ''}${milestone.off ? ' is-off' : ''}`) as HTMLButtonElement;
    button.type = 'button';
    button.style.setProperty('--p', String(milestone.at));
    button.dataset.key = `${model.index}:${milestone.mark}`;
    button.disabled = !model.pressable;
    button.setAttribute('aria-label', `${model.name}: ${milestone.text}, ${milestone.beads} ${milestone.beads === 1 ? 'bead' : 'beads'}`);
    if (model.pressable) {
      button.title = WAGER_PAGE_WORDS.risk;
      button.setAttribute('aria-pressed', String(milestone.mine));
      button.addEventListener('click', () => handlers.onPick?.(model.index));
    }
    const fig = element('span', 'wp-fig');
    fig.append(element('span', 'wp-fig-text', milestone.text), trayNode(milestone.beads, model.beadInk));
    button.append(fig);
    track.append(button);
  }
  for (const marker of model.markers) {
    const node = element('span', `wp-claim${marker.you ? ' is-you' : ''}${marker.right ? ' is-right' : ''}`);
    node.style.setProperty('--p', String(marker.at));
    node.style.setProperty('--c', marker.ink);
    node.style.setProperty('--r', String(marker.row));
    const label = element('span', 'wp-claim-label');
    label.append(element('b', undefined, marker.name), ' · ', element('span', 'wp-claim-figure', marker.figure));
    node.append(element('i', 'wp-claim-dot'), label);
    track.append(node);
  }
  panel.append(track);
  return panel;
}

/**
 * The Faith sheet's Bonuses tab: what your gods and your religion's beliefs
 * give you, and what comes next.
 *
 * The approved design is the final Faith sheet design of 2026-11-26
 * (`docs/flags.md`, "Faith sheet, final design: approved with changes"; the
 * page and its toys are `~/code/webciv-review/rites-shots/faith-final.html`).
 * The user on Bonuses: "sure, this works". What is on it:
 *
 *   - **Four figures** over the tablets. Towns follow: the towns where more
 *     than half the citizens follow your religion, yours and foreign.
 *     Followers: every citizen in the world who follows it. Paid each turn:
 *     what your gods and your religion's beliefs pay you, by yield (rites are
 *     on their own tab and are not in it, and neither is the founder's share,
 *     which the user wants removed from the game). Where it stands: its place
 *     among the world's religions by towns, counted over the whole world, with
 *     a religion the seat has not met counted and not named (`faithWorld.ts`).
 *   - **Your gods**, as the first pass's tablets: the painting, the name, and
 *     one figure on In play's foot plate. An empty place is a dashed outline
 *     that says what it waits for.
 *   - **Your religion's beliefs**: the follower beliefs, then **the next
 *     belief** as one lit place with one button, then the empty places, a thin
 *     line, and the enhancer beliefs. The button draws the belief with a
 *     prophet that has both charges, or calls a prophet when there is none
 *     (the user: "this could also call a prophet when you don't have one").
 *     With no religion, the same place says "Found your religion".
 *   - **One line of words** under the tablets. Resting on a tablet writes what
 *     it does into that line. Nothing else is rebuilt on a hover.
 *
 * Every figure is the simulation's: `explainReligionLedgerByPlace` (the
 * Ledger's attribution, so a tablet wears the figure the Ledger counts),
 * `describeCard` for the clauses, `pantheonPlaces` and `explainNextRung` for
 * the empty places at the fire, `gainBeliefError` and `purchaseError` for the
 * next belief. The tab sends no command itself: the button hands its act to
 * the sheet (`religionScreen.ts`), which asks the gate again and sends it.
 *
 * `bonusesTabModel` is pure and is what the tests read. `drawBonusesTab` builds
 * the elements once a paint. Nothing on the tab moves: no deal, no count, no
 * per-frame work (the user on the design: "it runs pretty slowly in the
 * browser, pay attention to the performance").
 */

// The tablet, the button, the figures and the line of words are the Rites
// tab's; the foot plate is In play's. Imported here so any page that draws a
// tablet (the flair gallery) has their rules.
import './ritesTab.css';
import './inPlayScreen.css';
import './bonusesTab.css';
import { buildingDef } from '../sim/buildingData';
import type { BuildingId } from '../sim/buildingData';
import { type CityYields, emptyCityYields } from '../sim/cities';
import { type ReligionLedgerPlaces, explainReligionLedgerByPlace } from '../sim/ledgerFold';
import { seatName } from '../sim/leaderData';
import { getTileAt, tileHex, wrappedDistance } from '../sim/map';
import { explainPurchaseCost, purchaseError } from '../sim/purchase';
import { readEmpire } from '../sim/readings';
import {
  explainNextRung,
  foundReligionError,
  gainBeliefError,
  maxReligions,
  nextBeliefPool,
  nextRungWords,
  pantheonPlaces,
  poolHeld,
  poolSlots,
  poolSlotsFor,
  religionBeliefPool,
} from '../sim/religion';
import { type BeliefAxis, type BeliefId, type ReligionBeliefPool, beliefDef } from '../sim/religionData';
import { CITY_YIELD_KEYS, type CityYieldKey } from '../sim/resourceData';
import {
  type City,
  type GameState,
  type Religion,
  capitalCityOf,
  cityReligion,
  followerCount,
  foundedReligion,
  playerById,
} from '../sim/state';
import { type CardClause, describeCard, religionFounder } from '../sim/statecraft';
import { hasTech } from '../sim/tech';
import { techDef } from '../sim/techData';
import { UNIT_TYPE_IDS, type UnitTypeId, unitDef } from '../sim/unitData';
import { yieldShows } from '../sim/yieldFormat';
import { beliefWindowNode } from './beliefPictures';
import { cityDisplayName } from './cityDisplay';
import { element, withArticle } from './dom';
import type { bindObjectHover } from './objectHover';
import { beliefCardType, listWords, poolTech, poolTechName } from './faithReading';
import { placeWord, religionStandings, standingPlace } from './faithWorld';
import { figure, netFigure, signedFigure } from './figures';
import { type Pays, plateFace } from './yieldPreview';
import { inPlayPlateNode } from './inPlayForms';
import { setDescriptorText } from './keywords';
import { yieldMarkNode } from './yieldMark';

// --- the model ----------------------------------------------------------------------

/** What a tablet stands for. */
type BonusKind = 'god' | 'follower' | 'enhancer';

/** One tablet: a god or a belief, with what it paid this turn. */
export interface BonusCard {
  /** "card:<belief id>", the Ledger's key for the source. */
  key: string;
  belief: BeliefId;
  kind: BonusKind;
  name: string;
  /** The belief's axis, which picks the tablet's ink. */
  axis: BeliefAxis;
  /** The describer's clauses, keyword marks kept for the writer. */
  clauses: CardClause[];
  /** The Ledger's figure for this source this turn. */
  paid: CityYields;
  /** The towns it paid anything in this turn. */
  towns: number;
  /** Plain words for a tablet that pays no yield for a reason worth saying, or `null`. */
  quiet: string | null;
}

/** An empty place, drawn as a dashed outline. */
export interface BonusGhost {
  key: string;
  title: string;
  /** What it waits for, or an empty string. */
  text: string;
  /** How close the bank is to the next god, from 0 to 1, for the first open place at the fire. */
  progress: number | null;
}

/** One of the four figures over the tablets. */
export interface BonusFigure {
  value: string;
  label: string;
  note: string;
}

/** One religion's bar in "Where it stands". */
export interface RankBar {
  towns: number;
  /** The share of the tallest bar, from 0 to 1. */
  height: number;
  ink: string;
  /** The religion's name, or `null` for one the seat has not met. */
  name: string | null;
  ours: boolean;
}

/** "Where it stands": a place, or with no religion the count founded. */
export interface RankFigure extends BonusFigure {
  bars: RankBar[];
  /** The sentence the foot line says while the figure has the pointer or the keyboard. */
  say: string;
}

/**
 * **The next belief**: the one lit place in the row of beliefs, and its act.
 * `act` is what the button hands the sheet; `refusal` is the gate's sentence
 * when the act cannot be taken now (the button is then shut and the sentence
 * is printed in the place).
 */
export interface NextBelief {
  title: string;
  text: string;
  act: { kind: 'draw'; unitId: number } | { kind: 'call'; cityId: number; price: number } | null;
  refusal: string | null;
}

/** Everything the Bonuses tab shows. Pure, and the whole of what a test can pin. */
export interface BonusesModel {
  seat: number;
  /** Your religion's name, or `null` before one is founded. */
  religion: string | null;
  figures: {
    towns: BonusFigure;
    followers: BonusFigure;
    /** What your gods and beliefs pay a turn, by yield. */
    paid: { pays: CityYields; label: string; note: string };
    rank: RankFigure;
  };
  gods: { cards: BonusCard[]; ghosts: BonusGhost[]; note: string };
  beliefs: {
    title: string;
    note: string;
    followers: BonusCard[];
    enhancers: BonusCard[];
    /** The empty places after the next belief, in each pool. */
    followerGhosts: BonusGhost[];
    enhancerGhosts: BonusGhost[];
  };
  /** The next belief, or `null` when every place is full. */
  next: NextBelief | null;
  /** The row the next belief stands in. */
  nextPool: ReligionBeliefPool;
  /** What the line under the tablets says at rest. */
  rest: string;
}

/** The words the tab prints. Plain, and no number in any of them. */
export const BONUS_WORDS = {
  rest: 'Hover over a tablet to read its effects.',
  nothing: 'Nothing pays yet.',
  townsFollow: 'towns follow',
  followers: 'followers',
  paid: 'paid each turn',
  noReligion: 'no religion yet',
  byGods: 'by your gods',
  byGodsAndBeliefs: 'by your gods and beliefs',
  overTheWorld: 'by towns, over the whole world',
  founded: 'founded in the world',
  rankSay: 'Its place by towns that follow, over the whole world. A religion you have not met is counted and not named.',
  foundedSay: 'The religions founded in the world, and the most it will hold.',
  found: 'Found your religion',
  takesAProphet: 'It takes a prophet with two charges.',
  drawIt: 'Draw it',
  noTown: 'You hold no town to call a prophet in.',
  bagEmpty: 'No belief is left to draw.',
  holdingSite: 'A prophet founds it where it plants the holy site.',
} as const;

/** "first", "second", … for a place's title. */
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

function ordinal(place: number): string {
  return ORDINALS[place - 1] ?? placeWord(place);
}

/** The six voices of several figures, added up. */
function addUp(figures: readonly CityYields[]): CityYields {
  const total = emptyCityYields();
  for (const paid of figures) for (const key of CITY_YIELD_KEYS) total[key] += paid[key];
  return total;
}

/** True when a figure has anything worth printing in it. */
function pays(paid: CityYields): boolean {
  return CITY_YIELD_KEYS.some((key) => yieldShows(paid[key]));
}

/** "1 town", "3 towns". */
function townsWord(count: number): string {
  return `${count} ${count === 1 ? 'town' : 'towns'}`;
}

/**
 * The buildings a belief opens (`unlocksBuilding`). Read here for one reason: a
 * tablet whose only gift is a building pays no yield of its own, because the
 * Ledger counts the building's yield with buildings, and the tablet should say
 * so rather than look idle.
 */
function opensBuildings(id: BeliefId): BuildingId[] {
  const out: BuildingId[] = [];
  for (const effect of beliefDef(id).effects) {
    if (effect.kind === 'unlocksBuilding') out.push(effect.building);
  }
  return out;
}

/**
 * The piece a prophet is: the roster row with the `prophesies` marker. A
 * marker, never a name, so a renamed piece needs no edit here.
 */
function prophetType(): UnitTypeId | null {
  return UNIT_TYPE_IDS.find((id) => unitDef(id).prophesies === true && unitDef(id).retired !== true) ?? null;
}

/** The town of the seat's own at the least distance from a hex, or `undefined`. */
function nearestTown(state: GameState, seat: number, at: { col: number; row: number }): City | undefined {
  const here = getTileAt(state.map, at.col, at.row);
  if (!here) return undefined;
  const eye = tileHex(here);
  let best: City | undefined;
  let least = Infinity;
  for (const city of state.cities) {
    if (city.ownerId !== seat) continue;
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile) continue;
    const distance = wrappedDistance(state.map, eye, tileHex(tile));
    if (distance < least) {
      least = distance;
      best = city;
    }
  }
  return best;
}

/**
 * **The prophet that can draw a belief now**: the first prophet of the seat's
 * own that `gainBeliefError` would let draw, in `state.units` order.
 */
export function prophetReadyToDraw(state: GameState, seat: number): { unitId: number; near: string | null } | null {
  for (const unit of state.units) {
    if (unit.ownerId !== seat || unitDef(unit.type).prophesies !== true) continue;
    if (gainBeliefError(state, seat, unit.id) !== null) continue;
    const town = nearestTown(state, seat, unit);
    return { unitId: unit.id, near: town === undefined ? null : cityDisplayName(state, town) };
  }
  return null;
}

/** The act of calling a prophet in the capital (or the first town), with the gate's answer. */
function callAProphet(state: GameState, seat: number): Pick<NextBelief, 'act' | 'refusal'> & { text?: string } {
  const type = prophetType();
  const city = capitalCityOf(state, seat) ?? state.cities.find((one) => one.ownerId === seat);
  if (type === null || city === undefined) return { act: null, refusal: null, text: BONUS_WORDS.noTown };
  const item = { kind: 'unit', id: type } as const;
  const price = explainPurchaseCost(state, seat, city.id, item, 'faith');
  const refusal = purchaseError(state, seat, city.id, item, 'faith');
  if (price === null) return { act: null, refusal };
  return { act: { kind: 'call', cityId: city.id, price: price.total }, refusal };
}

/** The next belief, or `null` when every place is full. */
function nextBelief(state: GameState, seat: number, mine: Religion | null): { next: NextBelief | null; pool: ReligionBeliefPool } {
  if (mine === null) {
    const blocker = foundReligionError(state, seat);
    if (blocker !== null) return { next: { title: BONUS_WORDS.found, text: `${blocker}.`, act: null, refusal: null }, pool: 'follower' };
    // A prophet already in the field founds the religion on the map, so the
    // place says so rather than selling a second one.
    const waiting = state.units.find((unit) => unit.ownerId === seat && unitDef(unit.type).prophesies === true);
    if (waiting !== undefined) {
      const town = nearestTown(state, seat, waiting);
      const near = town === undefined ? 'Your prophet' : `Your prophet near ${cityDisplayName(state, town)}`;
      return { next: { title: BONUS_WORDS.found, text: `${near} founds it where it plants the holy site.`, act: null, refusal: null }, pool: 'follower' };
    }
    const call = callAProphet(state, seat);
    return { next: { title: BONUS_WORDS.found, text: call.text ?? BONUS_WORDS.takesAProphet, act: call.act, refusal: call.refusal }, pool: 'follower' };
  }
  const pool = nextBeliefPool(state, mine);
  if (pool === null) return { next: null, pool: 'enhancer' };
  const title = `A ${ordinal(poolHeld(mine, pool) + 1)} ${pool} belief`;
  const tech = poolTech(pool);
  if (pool === 'enhancer' && tech !== null && !hasTech(state, seat, tech)) {
    return { next: { title, text: `Needs ${poolTechName(pool)}.`, act: null, refusal: null }, pool };
  }
  if (religionBeliefPool(mine, pool, state.smallDecks === true).length === 0) {
    return { next: { title, text: BONUS_WORDS.bagEmpty, act: null, refusal: null }, pool };
  }
  const ready = prophetReadyToDraw(state, seat);
  if (ready !== null) {
    const who = ready.near === null ? 'Your prophet' : `Your prophet near ${ready.near}`;
    return { next: { title, text: `${who} has both charges.`, act: { kind: 'draw', unitId: ready.unitId }, refusal: null }, pool };
  }
  const call = callAProphet(state, seat);
  return { next: { title, text: call.text ?? BONUS_WORDS.takesAProphet, act: call.act, refusal: call.refusal }, pool };
}

/**
 * The outline for each empty place at the fire, saying what it waits for: a
 * place a technology has not opened names the technology; the first open place
 * prints the ladder's own sentence (`nextRungWords`) with the bank against the
 * price as a bar; a further open place waits for the one before it.
 */
function godGhosts(state: GameState, seat: number): BonusGhost[] {
  const ghosts: BonusGhost[] = [];
  const rung = explainNextRung(state, seat, readEmpire(state, seat).totals.faith);
  let first = true;
  pantheonPlaces(state, seat).forEach((place, index) => {
    if (place.belief !== null) return;
    const key = `ghost:god:${index}`;
    const title = `A ${ordinal(index + 1)} god`;
    if (place.awaits !== null) {
      ghosts.push({ key, title, text: `${techDef(place.awaits).name} opens this place.`, progress: null });
      return;
    }
    if (first && (rung.kind === 'open' || rung.kind === 'waiting')) {
      const progress = rung.kind === 'open' ? (rung.cost <= 0 ? 1 : Math.min(1, rung.banked / rung.cost)) : null;
      ghosts.push({ key, title, text: nextRungWords(rung), progress });
    } else {
      ghosts.push({ key, title, text: 'Named after the place before it.', progress: null });
    }
    first = false;
  });
  return ghosts;
}

/** The remaining places in a pool, numbered after its beliefs and next action. */
function poolGhosts(state: GameState, seat: number, pool: ReligionBeliefPool, slots: number, empty: number): BonusGhost[] {
  const ghosts: BonusGhost[] = [];
  const tech = poolTech(pool);
  const shut = pool === 'enhancer' && tech !== null && !hasTech(state, seat, tech);
  const text = shut ? `Needs ${poolTechName(pool)}.` : 'Needs a prophet.';
  for (let index = 0; index < empty; index++) {
    ghosts.push({
      key: `ghost:${pool}:${index}`,
      title: `A ${ordinal(slots - empty + index + 1)} ${pool} belief`,
      text,
      progress: null,
    });
  }
  return ghosts;
}

/**
 * Everything the Bonuses tab shows, for one seat.
 *
 * A tablet wears its source's figure from the Ledger
 * (`explainReligionLedgerByPlace`), and "Paid each turn" is the sum of those
 * figures over your gods and your religion's beliefs only.
 */
export function bonusesTabModel(state: GameState, seat: number): BonusesModel {
  const player = playerById(state, seat);
  const ledger = explainReligionLedgerByPlace(state, seat);
  const byKey = new Map<string, ReligionLedgerPlaces>();
  for (const entry of ledger) {
    if (entry.source.kind === 'card') byKey.set(`card:${entry.source.card}`, entry);
  }
  const mine = foundedReligion(state, seat) ?? null;
  const ours = state.cities.filter((city) => city.ownerId === seat);

  /** One tablet. `keptIn` is the towns the belief is kept in, where a building it opens may stand. */
  const tablet = (id: BeliefId, kind: BonusKind, keptIn: readonly City[]): BonusCard => {
    const key = `card:${id}`;
    const entry = byKey.get(key);
    const paid = entry?.paid ?? emptyCityYields();
    const card: BonusCard = {
      key,
      belief: id,
      kind,
      name: beliefDef(id).name,
      axis: beliefDef(id).axis,
      clauses: describeCard(id),
      paid,
      towns: (entry?.parts ?? []).filter((part) => part.cityId !== null && pays(part.paid)).length,
      quiet: null,
    };
    const buildings = opensBuildings(id);
    if (!pays(paid) && buildings.length > 0) {
      const names = listWords(buildings.map((building) => buildingDef(building).name));
      const standing = keptIn.filter((city) => buildings.some((building) => city.buildings.includes(building)));
      card.quiet =
        standing.length === 0
          ? `It pays once ${withArticle(names)} stands.`
          : `The ${names} pays, and is counted with buildings.`;
    }
    return card;
  };

  // Your gods, in the pantheon's own order.
  const gods = (player?.pantheon.beliefs ?? []).map((id) => tablet(id, 'god', ours));
  const places = pantheonPlaces(state, seat);

  // Your religion's beliefs.
  const followers: BonusCard[] = [];
  const enhancers: BonusCard[] = [];
  let followerSlots = poolSlots('follower');
  let enhancerSlots = poolSlots('enhancer');
  if (mine !== null) {
    const following = ours.filter((city) => cityReligion(city) === mine.id);
    const holder = religionFounder(state, mine);
    for (const id of mine.follower) followers.push(tablet(id, 'follower', following));
    for (const id of mine.enhancer) {
      const card = tablet(id, 'enhancer', following);
      // An enhancer works for whoever holds the holy city, which after a
      // conquest is not the founder.
      if (holder !== seat) card.quiet = `Your holy city is held by ${seatName(state, holder)}, so this belief works for them.`;
      enhancers.push(card);
    }
    followerSlots = poolSlotsFor(state, mine, 'follower');
    enhancerSlots = poolSlotsFor(state, mine, 'enhancer');
  }
  const { next, pool: nextPool } = nextBelief(state, seat, mine);
  const emptyFollowers = Math.max(0, followerSlots - followers.length) - (next !== null && nextPool === 'follower' ? 1 : 0);
  const emptyEnhancers = Math.max(0, enhancerSlots - enhancers.length) - (next !== null && nextPool === 'enhancer' ? 1 : 0);

  // The four figures.
  let majorityHome = 0;
  let majorityAbroad = 0;
  let citizens = 0;
  let homes = 0;
  if (mine !== null) {
    for (const city of state.cities) {
      if (cityReligion(city) === mine.id) {
        if (city.ownerId === seat) majorityHome += 1;
        else majorityAbroad += 1;
      }
      const held = followerCount(city, mine.id);
      if (held > 0) {
        citizens += held;
        homes += 1;
      }
    }
  }
  const paid = addUp([...gods, ...followers, ...enhancers].map((card) => card.paid));
  const standings = religionStandings(state, seat);
  const tallest = Math.max(1, ...standings.map((one) => one.towns));
  const rank: RankFigure =
    mine === null
      ? {
          value: figure(state.religions.length),
          label: `of ${maxReligions(state)} religions`,
          note: BONUS_WORDS.founded,
          bars: [],
          say: BONUS_WORDS.foundedSay,
        }
      : {
          value: placeWord(standingPlace(standings, mine.id)),
          label: `of ${standings.length} ${standings.length === 1 ? 'religion' : 'religions'}`,
          note: BONUS_WORDS.overTheWorld,
          bars: standings.map((one) => ({
            towns: one.towns,
            height: one.towns / tallest,
            ink: one.ink,
            name: one.name,
            ours: one.ours,
          })),
          say: BONUS_WORDS.rankSay,
        };

  const anything = gods.length + followers.length + enhancers.length > 0;
  return {
    seat,
    religion: mine?.name ?? null,
    figures: {
      towns: {
        value: figure(majorityHome + majorityAbroad),
        label: BONUS_WORDS.townsFollow,
        note: mine === null ? BONUS_WORDS.noReligion : `${majorityHome} yours · ${majorityAbroad} foreign`,
      },
      followers: {
        value: figure(citizens),
        label: BONUS_WORDS.followers,
        note: mine === null ? BONUS_WORDS.noReligion : `citizens, in ${townsWord(homes)}`,
      },
      paid: { pays: paid, label: BONUS_WORDS.paid, note: mine === null ? BONUS_WORDS.byGods : BONUS_WORDS.byGodsAndBeliefs },
      rank,
    },
    gods: {
      cards: gods,
      ghosts: godGhosts(state, seat),
      note: `${gods.length} of ${Math.max(gods.length, places.length)}`,
    },
    beliefs: {
      title: mine === null ? 'Beliefs of your religion' : `Beliefs of ${mine.name}`,
      note: `followers ${followers.length} of ${followerSlots} · enhancers ${enhancers.length} of ${enhancerSlots}`,
      followers,
      enhancers,
      followerGhosts: poolGhosts(state, seat, 'follower', followerSlots, emptyFollowers),
      enhancerGhosts: poolGhosts(state, seat, 'enhancer', enhancerSlots, emptyEnhancers),
    },
    next,
    nextPool,
    rest: anything ? BONUS_WORDS.rest : BONUS_WORDS.nothing,
  };
}

// --- the drawing -----------------------------------------------------------------------

/** What the drawing calls out to. The sheet owns the act; the drawing decides nothing. */
export interface BonusesHandlers {
  next: (act: NonNullable<NextBelief['act']>) => void;
  hover?: typeof bindObjectHover;
}

/** A yield bag as In play's bag of voices, for the foot plate. */
function paysOf(paid: CityYields): Pays {
  const out: Pays = {};
  for (const key of CITY_YIELD_KEYS) if (yieldShows(paid[key])) out[key] = paid[key];
  return out;
}

/** A figure in its yield's lit ink, with its mark. */
function figureNode(voice: CityYieldKey, amount: number): HTMLElement {
  const span = element('span', 'rt-fig is-lit');
  span.dataset.voice = voice;
  span.append(element('b', '', signedFigure(amount)), yieldMarkNode(voice));
  return span;
}

/** A price in faith's ink, with its mark. */
function priceNode(amount: number): HTMLElement {
  const span = element('span', 'rt-fig');
  span.dataset.voice = 'faith';
  span.append(element('b', '', netFigure(amount)), yieldMarkNode('faith'));
  return span;
}

/**
 * **A tablet's arched window**: the belief's painting when one exists, and the
 * drawn belief mark otherwise (`beliefWindowNode`, the one window the In play
 * tablet and the belief offer also draw).
 */
function windowNode(card: BonusCard): HTMLElement {
  return beliefWindowNode(card.belief, 'belief');
}

/**
 * One tablet: a button, so the keyboard reaches it, with the window, the name
 * and In play's foot plate. Its clauses are never links, since it is a button.
 */
export function drawTablet(card: BonusCard): HTMLElement {
  const button = element('button', 'rt-tablet bo-tablet bo-step');
  button.type = 'button';
  button.dataset.key = card.key;
  button.dataset.src = card.key;
  button.dataset.axis = card.axis;
  // What it is, for a screen reader, in the one table's words (`beliefCardType`).
  button.setAttribute('aria-label', `${card.name}, ${beliefCardType(card.kind === 'god' ? undefined : card.kind)}`);
  button.append(windowNode(card), element('span', 'rt-tablet-name', card.name));
  const plate = inPlayPlateNode(plateFace(paysOf(card.paid), null));
  plate.setAttribute('aria-hidden', 'true');
  button.append(plate);
  return button;
}

/** One empty place, as a dashed outline. */
export function drawGhost(ghost: BonusGhost): HTMLElement {
  const face = element('div', 'bo-ghost');
  face.dataset.src = ghost.key;
  face.append(element('b', 'bo-ghost-title', ghost.title));
  if (ghost.text !== '') face.append(element('span', 'bo-ghost-text', ghost.text));
  if (ghost.progress !== null) {
    const bar = element('span', 'bo-ghost-bar');
    bar.setAttribute('aria-hidden', 'true');
    const fill = element('span', 'bo-ghost-fill');
    fill.style.width = `${Math.round(ghost.progress * 100)}%`;
    bar.append(fill);
    face.append(bar);
  }
  return face;
}

/** The lit place of the next belief, with its one button; or the sentence of what was just done. */
function drawNext(next: NextBelief, handlers: BonusesHandlers, done: string | null): HTMLElement {
  if (done !== null) {
    const face = element('div', 'bo-ghost bo-next is-done');
    face.dataset.src = 'next';
    face.append(element('b', 'bo-ghost-title', done));
    return face;
  }
  const face = element('div', next.act === null ? 'bo-ghost bo-next is-shut' : 'bo-ghost bo-next');
  face.dataset.src = 'next';
  face.dataset.say = 'next';
  face.append(element('b', 'bo-ghost-title', next.title));
  face.append(element('span', 'bo-ghost-text', next.text));
  const act = next.act;
  if (act === null) return face;
  const button = element('button', 'rt-light bo-next-act bo-step');
  button.type = 'button';
  button.dataset.key = 'next';
  if (act.kind === 'draw') {
    button.append(element('span', 'bo-next-words', BONUS_WORDS.drawIt));
    button.setAttribute('aria-label', `${BONUS_WORDS.drawIt}: ${next.title}`);
  } else {
    button.append(element('span', 'bo-next-words', 'Call a prophet'), priceNode(act.price));
    button.setAttribute('aria-label', `Call a prophet for ${act.price} faith`);
  }
  if (next.refusal !== null) {
    button.disabled = true;
    button.title = next.refusal;
    face.append(button, element('span', 'bo-next-refusal', next.refusal));
    return face;
  }
  button.addEventListener('click', () => handlers.next(act));
  face.append(button);
  return face;
}

/** One of the three plain figures. */
function drawStat(stat: BonusFigure, className = 'bo-stat'): HTMLElement {
  const box = element('div', className);
  box.append(element('b', 'bo-stat-value', stat.value));
  box.append(element('span', 'bo-stat-label', stat.label));
  box.append(element('small', 'bo-stat-note', stat.note));
  return box;
}

/** "Paid each turn": one figure for each yield the gods and beliefs pay. */
function drawPaid(paid: BonusesModel['figures']['paid']): HTMLElement {
  const box = element('div', 'bo-stat is-wide');
  const value = element('b', 'bo-stat-value bo-pay');
  let any = false;
  for (const key of CITY_YIELD_KEYS) {
    if (!yieldShows(paid.pays[key])) continue;
    value.append(figureNode(key, paid.pays[key]));
    any = true;
  }
  if (!any) value.textContent = '0';
  box.append(value, element('span', 'bo-stat-label', paid.label), element('small', 'bo-stat-note', paid.note));
  return box;
}

/** "Where it stands": the place, the bars of the world's religions, and what it counts. */
function drawRank(rank: RankFigure, hover?: typeof bindObjectHover): HTMLElement {
  const box = element('div', 'bo-stat is-rank');
  const standings: string[] = [];
  box.tabIndex = 0;
  box.dataset.key = 'rank';
  box.dataset.say = 'rank';
  const value = element('b', 'bo-stat-value', rank.value);
  if (rank.bars.length > 0) {
    const bars = element('span', 'bo-bars');
    bars.setAttribute('aria-hidden', 'true');
    for (const bar of rank.bars) {
      const one = element('i', bar.ours ? 'bo-bar is-ours' : 'bo-bar');
      one.style.setProperty('--c', bar.ink);
      one.style.setProperty('--h', String(Math.round(bar.height * 1000) / 1000));
      const name = bar.name ?? 'A religion you have not met';
      if (hover) standings.push(`${name} (${townsWord(bar.towns)})`);
      else one.title = `${name}: ${townsWord(bar.towns)}`;
      bars.append(one);
    }
    value.append(bars);
  }
  box.append(value, element('span', 'bo-stat-label', rank.label), element('small', 'bo-stat-note', rank.note));
  box.setAttribute('aria-label', `${rank.value} ${rank.label}, ${rank.note}`);
  hover?.(box, 'Faith', 'Where it stands', (body) => {
    body.append(document.createTextNode(rank.say));
    if (standings.length) body.append(element('div', 'object-hover-note', standings.join(' · ')));
  });
  return box;
}

/** A row's heading: the name in small caps, and a count in mono. */
function rowHead(title: string, note: string): HTMLElement {
  const head = element('h3', 'bo-hd', title);
  head.append(element('small', undefined, note));
  return head;
}

/**
 * The floating label supplies its own heading. Both presentations use the same
 * clauses and payments, with no live links inside the transient description.
 */
function writeTablet(into: HTMLElement, card: BonusCard, includeName = true): void {
  into.replaceChildren();
  into.classList.remove('wanting');
  if (includeName) into.append(element('b', 'rt-say-lead', `${card.name}. `));
  card.clauses.forEach((clause, at) => {
    if (at > 0) into.append(document.createTextNode(' · '));
    const item = element('span', 'bo-say-clause');
    setDescriptorText(item, clause.text, { linked: false });
    into.append(item);
  });
  if (pays(card.paid)) {
    into.append(document.createTextNode(' · '));
    for (const key of CITY_YIELD_KEYS) {
      if (!yieldShows(card.paid[key])) continue;
      const num = element('span', 'rt-n', signedFigure(card.paid[key]));
      num.dataset.voice = key;
      into.append(num, yieldMarkNode(key), document.createTextNode(' '));
    }
    if (card.towns > 0) into.append(document.createTextNode(`in ${townsWord(card.towns)}`));
  } else if (card.quiet !== null) {
    into.append(document.createTextNode(` · ${card.quiet}`));
  }
}

/** Writes a plain sentence into the foot line, with a lead when one is given. */
function writePlain(into: HTMLElement, lead: string | null, text: string, wanting = false): void {
  into.replaceChildren();
  into.classList.toggle('wanting', wanting);
  if (lead !== null) into.append(element('b', 'rt-say-lead', `${lead}. `));
  into.append(document.createTextNode(text));
}

/** The step an arrow key takes along the tablets. */
function arrowStep(key: string): number {
  if (key === 'ArrowRight' || key === 'ArrowDown') return 1;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return -1;
  return 0;
}

/**
 * The Bonuses tab, drawn once per paint. A hover or focus describes the
 * tablet beside it in the court, or on the foot line in the standalone sheet.
 */
export function drawBonusesTab(model: BonusesModel, handlers: BonusesHandlers, done: string | null): HTMLElement {
  const tab = element('section', 'bo-tab');
  tab.setAttribute('aria-label', 'Bonuses');
  const main = element('div', 'bo-main');

  const stats = element('div', 'bo-stats');
  stats.append(
    drawStat(model.figures.towns),
    drawStat(model.figures.followers),
    drawPaid(model.figures.paid),
    drawRank(model.figures.rank, handlers.hover),
  );
  main.append(stats);

  const tablets: { node: HTMLElement; card: BonusCard }[] = [];
  const add = (row: HTMLElement, card: BonusCard): void => {
    const node = drawTablet(card);
    tablets.push({ node, card });
    row.append(node);
  };

  const godsBlock = element('section', 'bo-block is-gods');
  godsBlock.append(rowHead('Your gods', model.gods.note));
  const godsRow = element('div', 'bo-row');
  for (const card of model.gods.cards) add(godsRow, card);
  for (const ghost of model.gods.ghosts) godsRow.append(drawGhost(ghost));
  godsBlock.append(godsRow);
  main.append(godsBlock);

  const beliefs = model.beliefs;
  const beliefBlock = element('section', 'bo-block is-beliefs');
  beliefBlock.append(rowHead(beliefs.title, beliefs.note));
  const beliefRow = element('div', 'bo-row');
  for (const card of beliefs.followers) add(beliefRow, card);
  if (model.next !== null && model.nextPool === 'follower') beliefRow.append(drawNext(model.next, handlers, done));
  for (const ghost of beliefs.followerGhosts) beliefRow.append(drawGhost(ghost));
  const line = element('span', 'bo-sep');
  line.setAttribute('aria-hidden', 'true');
  beliefRow.append(line);
  for (const card of beliefs.enhancers) add(beliefRow, card);
  if (model.next !== null && model.nextPool === 'enhancer') beliefRow.append(drawNext(model.next, handlers, done));
  for (const ghost of beliefs.enhancerGhosts) beliefRow.append(drawGhost(ghost));
  beliefBlock.append(beliefRow);
  main.append(beliefBlock);
  tab.append(main);

  // The one line of words, and what writes it.
  const cap = element('div', 'rt-cap bo-cap');
  const say = element('p', 'rt-say');
  say.setAttribute('aria-live', 'polite');
  cap.append(say);
  tab.append(cap);
  const rest = (): void => writePlain(say, null, model.rest);
  rest();
  for (const { node, card } of tablets) {
    if (handlers.hover) {
      const kind = beliefCardType(card.kind === 'god' ? undefined : card.kind);
      handlers.hover(node, kind, card.name, (body) => writeTablet(body, card, false));
      continue;
    }
    const speak = (): void => writeTablet(say, card);
    node.addEventListener('pointerenter', speak);
    node.addEventListener('focus', speak);
    node.addEventListener('pointerleave', rest);
    node.addEventListener('blur', rest);
  }
  const rank = stats.querySelector<HTMLElement>('.is-rank');
  if (rank && !handlers.hover) {
    const speak = (): void => writePlain(say, 'Where it stands', model.figures.rank.say);
    rank.addEventListener('pointerenter', speak);
    rank.addEventListener('focus', speak);
    rank.addEventListener('pointerleave', rest);
    rank.addEventListener('blur', rest);
  }
  const next = model.next;
  const nextFace = beliefRow.querySelector<HTMLElement>('.bo-next');
  if (next !== null && nextFace !== null && done === null) {
    const words = next.refusal ?? next.text;
    const speak = (): void => writePlain(say, next.title, words, next.refusal !== null);
    nextFace.addEventListener('pointerenter', speak);
    nextFace.addEventListener('pointerleave', rest);
    const button = nextFace.querySelector<HTMLElement>('.bo-next-act');
    button?.addEventListener('focus', speak);
    button?.addEventListener('blur', rest);
  }

  // The arrows walk the tablets and the next belief's button, in the order drawn.
  tab.addEventListener('keydown', (event: KeyboardEvent) => {
    const step = arrowStep(event.key);
    if (step === 0) return;
    const steps = [...tab.querySelectorAll<HTMLElement>('.bo-step')];
    const at = steps.findIndex((node) => node === document.activeElement);
    if (at < 0) return;
    event.preventDefault();
    steps[(at + step + steps.length) % steps.length]?.focus();
  });
  return tab;
}

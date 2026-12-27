/**
 * The Faith sheet's **Spread** tab: a chart of religious pressure, with the
 * religious units called on it.
 *
 * The spec is the ruling "Faith sheet, final design: approved with changes
 * (2026-11-26)" in `docs/flags.md`, and the approved design in
 * `~/code/webciv-review/rites-shots/faith-final.html`.
 *
 * What the chart shows:
 *
 * - **Towns** as rings at their places on the map, sized by their citizens. A
 *   town of the seat's own has a thick ring in the seat's banner colour; a
 *   foreign town a thin ring in its owner's colour (`readableInk`).
 * - **A star** inside each ring in the colour of the religion that more than
 *   half the town follows, sized by its followers. A holy city has an eight
 *   point star.
 * - **Lines** of pressure from the town it comes from to the town it presses,
 *   in the pressing religion's colour. A thicker line is more pressure. Rest on
 *   a line to see its parts (`explainPressureBySource`).
 * - **Missions** as small crosses in their religion's colour, beside the town
 *   they stand in (`City.missions`). A mission presses only that town, so it
 *   has no line. Rest on one to see whose it is and when it opens. The side
 *   lists the seat's own missions with what each pays.
 * - **The land** as the Caravans chart's hand-drawn outline (`chartShape.ts`),
 *   drawn in the night-sky style and clipped to the explored ground.
 *
 * The rail at the top right lists the religious units. A unit granted by a
 * card appears once unlocked. Press a portrait, then a town of yours to send
 * the ordinary `purchaseItem` command. Every refusal is `purchaseError`'s
 * sentence. Units already in the field are not drawn (the user, 2026-11-26).
 *
 * **What the seat may know.** The chart shows the towns the board's fog rule
 * shows (`chartTowns`): the seat's own, and every town on ground it has
 * explored, new ones included, in sight or not (the user's ruling of
 * 2026-11-27, `docs/flags.md` part F). Every town on the chart shows its
 * citizens, its followers by religion, its majority and every pressure on it.
 * A line is drawn where both its ends are on the chart. A source town on
 * ground the seat has never explored is named "a town not seen", with no line.
 *
 * **Cost.** The land is built once and cached while the explored ground and
 * the towns are unchanged. The lines and the towns are built only when what
 * they show changes (`SpreadWorld.key`). Zoom and pan move one element: the
 * world's layer takes one transform and the towns read the zoom from one CSS
 * property. A hover only moves the tip. Nothing runs while the chart is idle.
 *
 * The pure half (`spreadWorld`, `spreadScene`, `railTypes`) is exported for the
 * tests.
 */

import { badgeClassFor, unitBadgeUri } from '../art/unitBadges';
import './spreadTab.css';

import { missionPay, missionTurnsLeft } from '../sim/missions';
import { YIELD_GLYPH } from './figures';

import {
  type PressureSourceLine,
  MISSION_LINE,
  RESISTED_LINE,
  ALTAR_LINE,
  STRONGER_LINE,
  explainPressureBySource,
  foldPressureBySource,
  foundReligionError,
  holySites,
  maxReligions,
} from '../sim/religion';
import { RULES } from '../sim/rulesData';
import {
  type PurchasableItem,
  explainPurchaseCost,
  purchaseGate,
} from '../sim/purchase';
import {
  type City,
  type GameState,
  type Religion,
  capitalCityOf,
  cityReligion,
  foundedReligion,
  followerCount,
  hasEndedTurn,
} from '../sim/state';
import { cardPressureRule } from '../sim/statecraft';
import { isUnlocked } from '../sim/tech';
import { seatName } from '../sim/leaderData';
import { tileOwnerCityId } from '../sim/cities';
import { type UnitTypeId, UNIT_TYPE_IDS, unitDef } from '../sim/unitData';
import {
  type ChartPoint,
  type ChartTown,
  type ChartView,
  GROUND_BLANK,
  chartGround,
  chartPoint,
  chartSeam,
  chartTowns,
  fitView,
  loopsPath,
  seenColumnsOf,
  worldShape,
  zoomView,
} from './caravanChart';
import { cityDisplayName } from './cityDisplay';
import { element } from './dom';
import { readableInk, religionInk, religionMet } from './faithWorld';
import { netFigure, signedPressure } from './figures';
import { yieldMarkNode, yieldElement } from './yieldMark';

// --- words ---------------------------------------------------------------------

/** Every sentence the tab prints that is not a figure or a name. */
export const SPREAD_WORDS = {
  railTitle: 'Call a unit',
  railHint: 'press one, then a town of yours',
  pressTown: 'Press a town of yours to call it there.',
  escape: 'Escape lets go.',
  foreignTown: 'A unit is called in a town of yours.',
  noReligion: 'No religion yet',
  callProphet: 'Call a prophet, then plant its holy site.',
  callHere: 'call here',
  nothingPresses: 'Nothing presses it.',
  notSeen: 'not seen',
  noSite: 'none standing',
  unseenTown: 'a town not seen',
  mission: 'Mission',
  aMission: 'a mission',
  missionsTitle: 'Your missions',
  worldTitle: 'The world’s religions',
  noneFounded: 'None is founded yet.',
  keyOwn: 'your town, in your banner’s colour',
  keyStar: 'who follows',
  keyLine: 'a thicker line is more pressure',
  keyMission: 'a mission',
  yourTowns: 'Your towns',
  knownWorld: 'Known world',
  follow: 'follow',
  undecided: 'undecided',
  followRival: 'follow a rival',
  yours: 'yours',
} as const;

// --- the units on the rail ------------------------------------------------------

/**
 * The religious units: every unit row that faith buys and that is still
 * called, in the roster's order. Read off `UnitDef.purchase.currency`, so a
 * new religious unit joins the rail as a data row.
 */
export function railTypes(): UnitTypeId[] {
  return UNIT_TYPE_IDS.filter((type) => {
    const def = unitDef(type);
    return def.purchase?.currency === 'faith' && def.retired !== true && def.greatWork !== true;
  });
}

/** The same artwork as the board, without the colored rim. */
export function unitBadge(type: UnitTypeId): string {
  return unitBadgeUri(badgeClassFor(type));
}

/** What each unit does, in a short line, keyed by its roster markers. */
export function unitSays(type: UnitTypeId): string {
  const def = unitDef(type);
  if (def.prophesies === true) return 'Founds a religion, draws a belief, or opens a mission.';
  if (def.proclaims === true) return 'Opens a mission in a town, heals, or leaves a relic.';
  if (def.purges === true) return 'Pushes rival religions back in the towns round it.';
  if (def.category === 'military') return 'A soldier of your faith.';
  return '';
}

/** The town a unit is called in by default: the capital, or the first town. */
function homeTown(state: GameState, seat: number): City | undefined {
  return capitalCityOf(state, seat) ?? state.cities.find((city) => city.ownerId === seat);
}

// --- the chart's world: towns and lines ------------------------------------------

/** One town on the chart. */
export interface SpreadTown {
  id: number;
  /** The name the seat knows it by, with the capital's star. */
  name: string;
  col: number;
  row: number;
  /** The town's place in chart units (`chartPoint`). */
  x: number;
  y: number;
  ownerId: number;
  mine: boolean;
  /** Citizens. */
  population: number;
  /** The owner's colour on the dark ground. */
  ring: string;
  /** The religion more than half the town follows, or `null` for none. */
  majority: number | null;
  /** How many follow the majority religion, or the largest, for the star's size. */
  starFollowers: number;
  /** The star's colour, or `null` when no religion holds the town. */
  star: string | null;
  /** The religion whose holy city this is, when the seat may know it, or `null`. */
  holyOf: number | null;
  /** The town's own name for the card's head: its owner, or "yours". */
  owner: string;
  /** Followers by religion. */
  followers: { religion: number; count: number }[];
  /** The spoken name of the mark. */
  label: string;
}

/** One mission on the chart: a small cross beside its town. */
export interface SpreadMission {
  /** `mission:town:religion`: a town holds at most one of each religion. */
  key: string;
  /** The town it stands in. */
  town: number;
  /** Which of the town's missions this is, from nought, so two marks stand side by side. */
  slot: number;
  /** Did this seat send it? */
  ours: boolean;
  /** What it pays this turn, or when it opens: the side's words for one of ours. */
  says: string;
  /** The town's place in chart units (`chartPoint`). */
  x: number;
  y: number;
  /** The religion it presses (`Mission.religion`). */
  religion: number;
  ink: string;
  /** The one short line its hover prints: whose religion, and "Mission". */
  label: string;
}

/**
 * One line of pressure, for one religion, from one town to the town it presses.
 */
export interface SpreadLine {
  key: string;
  /** The source town's id. */
  from: number;
  to: number;
  religion: number;
  ink: string;
  /** The parts, one for each kind of source, in the order the tide walks them. */
  parts: { source: string; amount: number }[];
  total: number;
}

/** One religion's pressure on one town, as the town's card prints it. */
export interface TownPressure {
  religion: number;
  name: string;
  ink: string;
  /** Citizens who follow it. */
  following: number;
  /** What it presses a turn: the fold of the parts the seat may read. */
  total: number;
  /** Each source town's parts in words. */
  sources: { from: string; words: string }[];
  /** The town's own lines ("Resisted", "Altar"). */
  extras: { source: string; amount: number }[];
}

/** One row of the world's religions. */
export interface WorldRow {
  religion: number;
  name: string;
  ink: string;
  ours: boolean;
  /** The holy city's name, or the words for one not seen or none standing. */
  holyCity: string;
  /** Towns that follow it by majority, among the towns on the chart. */
  towns: number;
  /** What it presses on the seat's own towns a turn, added up. */
  onYou: number;
}

/** Everything the chart draws and the card reads that depends only on the board. */
export interface SpreadWorld {
  seat: number;
  width: number;
  seam: number;
  towns: SpreadTown[];
  /** The missions on ground the seat has explored, in map order. */
  missions: SpreadMission[];
  lines: SpreadLine[];
  /** By town id: every religion pressing it, as the seat may read it. */
  pressure: Map<number, TownPressure[]>;
  /** The world's religions the seat has met, its own first. */
  table: WorldRow[];
  /** How many religions are founded, and the most the world will hold. */
  founded: number;
  cap: number;
  /** Founded religions the seat has not met. */
  unmet: number;
  /** The seat's religion, or `null`. */
  religion: { id: number; name: string } | null;
  /** The explored ground's bounds, in chart units. */
  bounds: { x0: number; y0: number; x1: number; y1: number };
  /** What the chart is drawn from, as one string: the chart rebuilds only when it changes. */
  key: string;
}

/** "1 citizen", "9 citizens". */
export function citizensWords(count: number): string {
  return `${count} ${count === 1 ? 'citizen' : 'citizens'}`;
}

/** The part words of one line: "Holy site +6 · Trade route +3". */
export function partWords(parts: readonly { source: string; amount: number }[]): string {
  return parts.map((part) => `${part.source} ${signedPressure(part.amount)}`).join(' · ');
}

/**
 * Everything the chart shows for one seat, read off the board. Pure.
 *
 * The towns are `chartTowns`' (the board's fog rule). Each town's pressure is
 * `explainPressureBySource`, every religion and every line of it, in sight or
 * not.
 */
export function spreadWorld(state: GameState, seat: number): SpreadWorld {
  const { map } = state;
  const ground = chartGround(state, seat);
  const charted = chartTowns(state, seat);
  const seam = chartSeam(
    map.width,
    seenColumnsOf(map, ground),
    charted.filter((town) => town.mine).map((town) => town.col),
  );
  const mine = foundedReligion(state, seat) ?? null;
  const sites = holySites(state);
  const religionById = new Map<number, Religion>(state.religions.map((one) => [one.id, one]));
  const inks = new Map<number, string>();
  const inkOf = (religion: number): string => {
    let ink = inks.get(religion);
    if (ink === undefined) {
      const one = religionById.get(religion);
      ink = one === undefined ? '#8d8791' : religionInk(state, one);
      inks.set(religion, ink);
    }
    return ink;
  };
  const rings = new Map<number, string>();
  const ringOf = (owner: number): string => {
    let ink = rings.get(owner);
    if (ink === undefined) {
      ink = readableInk(state, owner);
      rings.set(owner, ink);
    }
    return ink;
  };
  const liveById = new Map<number, City>(state.cities.map((city) => [city.id, city]));

  // The holy cities, by town id.
  const holyByTown = new Map<number, number>();
  for (const religion of state.religions) {
    const site = religion.holySite;
    if (site === undefined) continue;
    const cityId = tileOwnerCityId(state, site.col, site.row);
    if (cityId !== null) holyByTown.set(cityId, religion.id);
  }

  // The religions the seat may name: met by the rule in `faithWorld.ts`, or
  // seen on a town on the chart below.
  const named = new Set<number>(state.religions.filter((one) => religionMet(state, seat, one)).map((one) => one.id));

  // Reading order (north to south, then west to east), so the Tab key walks
  // the chart the way an eye does.
  const ordered = [...charted].sort((a, b) => {
    const pa = chartPoint(map.width, seam, a.col, a.row);
    const pb = chartPoint(map.width, seam, b.col, b.row);
    return Math.round(pa.y * 2) - Math.round(pb.y * 2) || pa.x - pb.x || a.id - b.id;
  });

  const towns: SpreadTown[] = [];
  const townById = new Map<number, SpreadTown>();
  for (const chartTown of ordered) {
    const live = liveById.get(chartTown.id);
    const at = chartPoint(map.width, seam, chartTown.col, chartTown.row);
    const followers: { religion: number; count: number }[] = [];
    let majority: number | null = null;
    let starFollowers = 0;
    if (live !== undefined) {
      for (const religion of state.religions) {
        const count = followerCount(live, religion.id);
        if (count > 0) {
          followers.push({ religion: religion.id, count });
          named.add(religion.id);
        }
      }
      majority = cityReligion(live);
      starFollowers =
        majority === null
          ? followers.reduce((most, one) => Math.max(most, one.count), 0)
          : followerCount(live, majority);
    }
    const holy = holyByTown.get(chartTown.id);
    const holyOf = holy !== undefined && named.has(holy) ? holy : null;
    const name = live !== undefined ? cityDisplayName(state, live) : chartTown.name;
    const owner = chartTown.mine ? SPREAD_WORDS.yours : seatName(state, chartTown.ownerId);
    const town: SpreadTown = {
      id: chartTown.id,
      name,
      col: chartTown.col,
      row: chartTown.row,
      x: at.x,
      y: at.y,
      ownerId: chartTown.ownerId,
      mine: chartTown.mine,
      population: live?.population ?? chartTown.population,
      ring: ringOf(chartTown.ownerId),
      majority,
      starFollowers,
      star: majority === null ? null : inkOf(majority),
      holyOf,
      owner,
      followers,
      label: '',
    };
    towns.push(town);
    townById.set(town.id, town);
  }

  // The missions the seat may know of: those in the towns on the chart.
  // Labelled once every religion's name is decided, below.
  const missions: SpreadMission[] = [];
  for (const town of towns) {
    const city = liveById.get(town.id);
    for (const [slot, mission] of (city?.missions ?? []).entries()) {
      const left = missionTurnsLeft(state, mission);
      const pay = missionPay(state, city!, mission);
      const paid = [
        ...(pay.faith > 0 ? [`+${pay.faith}${YIELD_GLYPH.faith}`] : []),
        ...(pay.culture > 0 ? [`+${pay.culture}${YIELD_GLYPH.culture}`] : []),
      ].join(' ');
      missions.push({
        key: `mission:${town.id}:${mission.religion}`,
        town: town.id,
        slot,
        ours: mission.by === seat,
        says: left > 0 ? `opens in ${left} ${left === 1 ? 'turn' : 'turns'}` : paid === '' ? 'open' : paid,
        x: town.x,
        y: town.y,
        religion: mission.religion,
        ink: inkOf(mission.religion),
        label: left > 0 ? `opens in ${left} ${left === 1 ? 'turn' : 'turns'}` : '',
      });
    }
  }

  // The lines, and each town's pressure as its card prints it.
  const lines: SpreadLine[] = [];
  const pressure = new Map<number, TownPressure[]>();
  const onYou = new Map<number, number>();
  for (const town of towns) {
    const live = liveById.get(town.id);
    if (live === undefined) continue;
    const parts: PressureSourceLine[] = explainPressureBySource(state, live, sites);
    const rows: TownPressure[] = [];
    for (const religion of state.religions) {
      const own = parts.filter((part) => part.religion === religion.id);
      const following = town.followers.find((one) => one.religion === religion.id)?.count ?? 0;
      if (own.length === 0 && following === 0) continue;
      const total = foldPressureBySource(own, religion.id);
      if (own.length > 0) named.add(religion.id);
      // Group the parts by the town they come from, keeping the walk's order.
      // A mission's part is its own source, though the walk names the town it
      // stands in.
      const groups = new Map<
        string,
        { fromCityId: number | null; mission: boolean; parts: { source: string; amount: number }[] }
      >();
      const extras: { source: string; amount: number }[] = [];
      for (const part of own) {
        if (part.source === RESISTED_LINE || part.source === ALTAR_LINE || part.source === STRONGER_LINE) {
          extras.push({ source: part.source, amount: part.amount });
          continue;
        }
        const mission = part.source === MISSION_LINE;
        const key = mission ? 'mission' : String(part.fromCityId);
        let group = groups.get(key);
        if (group === undefined) {
          group = { fromCityId: mission ? null : part.fromCityId, mission, parts: [] };
          groups.set(key, group);
        }
        const same = group.parts.find((one) => one.source === part.source);
        if (same !== undefined) same.amount += part.amount;
        else group.parts.push({ source: part.source, amount: part.amount });
      }
      const sources: { from: string; words: string }[] = [];
      for (const group of groups.values()) {
        const total = group.parts.reduce((sum, part) => sum + part.amount, 0);
        if (group.mission) {
          sources.push({ from: SPREAD_WORDS.aMission, words: partWords(group.parts) });
          continue;
        }
        const source = group.fromCityId === null ? undefined : townById.get(group.fromCityId);
        sources.push({ from: source === undefined ? SPREAD_WORDS.unseenTown : source.name, words: partWords(group.parts) });
        // A line only where both its ends are on the chart.
        if (source === undefined || group.fromCityId === town.id) continue;
        lines.push({
          key: `${source.id}>${town.id}:${religion.id}`,
          from: source.id,
          to: town.id,
          religion: religion.id,
          ink: inkOf(religion.id),
          parts: group.parts,
          total,
        });
      }
      rows.push({
        religion: religion.id,
        name: religion.name,
        ink: inkOf(religion.id),
        following,
        total,
        sources,
        extras,
      });
      if (town.mine) onYou.set(religion.id, (onYou.get(religion.id) ?? 0) + total);
    }
    pressure.set(town.id, rows);
  }

  // The spoken names, now every religion's name is decided.
  for (const town of towns) {
    const parts = [town.name, town.owner];
    if (town.majority !== null) parts.push(`follows ${religionById.get(town.majority)?.name ?? ''}`);
    else parts.push('no religion has more than half');
    if (town.holyOf !== null) parts.push(`holy city of ${religionById.get(town.holyOf)?.name ?? ''}`);
    town.label = parts.join(', ');
  }
  for (const mission of missions) {
    const name = named.has(mission.religion) ? religionById.get(mission.religion)?.name : undefined;
    const head = name === undefined ? SPREAD_WORDS.mission : `${name} · ${SPREAD_WORDS.mission}`;
    mission.label = mission.label === '' ? head : `${head}, ${mission.label}`;
  }

  // The world's religions the seat has met, its own first.
  const table: WorldRow[] = state.religions
    .filter((one) => named.has(one.id))
    .sort((a, b) => Number(b.founderId === seat) - Number(a.founderId === seat) || a.id - b.id)
    .map((one) => {
      const holyId = [...holyByTown.entries()].find(([, religion]) => religion === one.id)?.[0];
      const holyTown = holyId === undefined ? undefined : townById.get(holyId);
      return {
        religion: one.id,
        name: one.name,
        ink: inkOf(one.id),
        ours: one.founderId === seat,
        holyCity: one.holySite === undefined || holyId === undefined ? SPREAD_WORDS.noSite : holyTown === undefined ? SPREAD_WORDS.notSeen : holyTown.name,
        towns: towns.filter((town) => town.majority === one.id).length,
        onYou: onYou.get(one.id) ?? 0,
      };
    });

  // The explored ground's bounds, for "Known world" and the zoom's limits.
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let index = 0; index < ground.length; index += 1) {
    if (ground[index] === GROUND_BLANK) continue;
    const at = chartPoint(map.width, seam, index % map.width, Math.floor(index / map.width));
    x0 = Math.min(x0, at.x);
    y0 = Math.min(y0, at.y);
    x1 = Math.max(x1, at.x);
    y1 = Math.max(y1, at.y);
  }
  const bounds =
    x0 === Infinity ? { x0: 0, y0: 0, x1: map.width + 0.5, y1: map.height * 0.866 } : { x0: x0 - 1, y0: y0 - 1, x1: x1 + 1, y1: y1 + 1 };

  const key = [
    seat,
    map.width,
    seam,
    towns.map((town) => `${town.id}.${town.x}.${town.y}.${town.ring}.${town.star ?? ''}.${town.population}.${town.starFollowers}.${town.holyOf ?? ''}.${town.name}`).join(','),
    missions.map((mission) => `${mission.key}.${mission.ink}.${mission.label}.${mission.says}`).join(','),
    lines.map((line) => `${line.key}.${line.total}`).join(','),
  ].join('|');

  return {
    seat,
    width: map.width,
    seam,
    towns,
    missions,
    lines,
    pressure,
    table,
    founded: state.religions.length,
    cap: maxReligions(state),
    unmet: state.religions.length - table.length,
    religion: mine === null ? null : { id: mine.id, name: mine.name },
    bounds,
    key,
  };
}

// --- the conversation and the side --------------------------------------------------

/** What the tab is doing: the unit held, the town chosen, the religion picked out, and the latest news. */
export interface SpreadView {
  held: UnitTypeId | null;
  selected: number | null;
  /** The religion whose lines alone are shown, or `null` for every religion. */
  religion: number | null;
  news: SpreadNews | null;
}

/** What the last act said. */
export interface SpreadNews {
  /** A refusal's sentence, or what was done. */
  say: string;
  /** The town that refused, for its mark to shake, or `null`. */
  refused: number | null;
  /** The town a unit was just called in, and which unit, or `null`. */
  called: { cityId: number; type: UnitTypeId } | null;
}

export function freshSpreadView(): SpreadView {
  return { held: null, selected: null, religion: null, news: null };
}

/** The gate's two answers for one unit in one town. */
export interface TownGate {
  refusal: string | null;
  /** True when the bank is the only thing that refuses. */
  short: boolean;
}

/** By unit type, then by town id: what the purchase gate says for each town of the seat's own. */
export type SpreadGates = Map<UnitTypeId, Map<number, TownGate>>;

/** The purchase gate for each visible portrait in every town of the seat's own. */
export function spreadGates(state: GameState, seat: number): SpreadGates {
  const gates: SpreadGates = new Map();
  const ours = state.cities.filter((city) => city.ownerId === seat);
  for (const type of railTypes()) {
    // Holy Order grants a new portrait. Once granted, it stays even if the
    // seat cannot afford it or has no suitable town to call it in.
    if (unitDef(type).unlockedByCard && !isUnlocked(state, seat, 'unit', type)) continue;
    const item: PurchasableItem = { kind: 'unit', id: type };
    const byTown = new Map<number, TownGate>();
    for (const city of ours) {
      const gate = purchaseGate(state, seat, city.id, item, 'faith');
      byTown.set(city.id, { refusal: gate.refusal, short: gate.refusal !== null && gate.shortfall !== null });
    }
    gates.set(type, byTown);
  }
  return gates;
}

/** One portrait on the rail. */
export interface RailUnit {
  type: UnitTypeId;
  name: string;
  says: string;
  badge: string;
  /** The unit's charges when it carries them, for the pips. */
  charges: number | null;
  /** The price in the town it would be called in by default, or `null` when the bank does not sell it. */
  price: number | null;
  held: boolean;
  /** The bank is the only thing that refuses it in every town. */
  short: boolean;
  /** Why no town of the seat's can call it, when the reason is not the bank; `null` when some town can. */
  shut: string | null;
}

/** What the side card shows. */
export type SpreadCard =
  | { kind: 'held'; unit: RailUnit; say: string | null }
  | { kind: 'town'; town: SpreadTown; pressure: TownPressure[]; calls: { type: UnitTypeId; name: string; price: number | null; refusal: string | null }[]; news: SpreadNews | null }
  | { kind: 'rest'; name: string; total: number; follow: number; undecided: number; rival: number }
  | { kind: 'none'; founded: number; cap: number; say: string; wanting: boolean };

/** The scene: the rail, the card, and how each town looks. Pure. */
export interface SpreadScene {
  rail: RailUnit[];
  card: SpreadCard;
  /** By town id while a unit is held: its gate's refusal, or `null` when it can call it. Foreign towns are absent. */
  open: Map<number, string | null> | null;
  /** Why nothing may be called now: the seat has ended its turn. */
  paused: string | null;
  /** The town to draw the holy site's reach round while the prophet is held, as the pointer finds it. */
  reach: number | null;
  /** How many of the seat's religious units are in the field. */
  inField: number;
}

/**
 * The side and the towns' looks for this conversation. `gates` is
 * `spreadGates`' answer for the same board (the sheet keeps it while the board
 * is unchanged).
 */
export function spreadScene(state: GameState, seat: number, world: SpreadWorld, view: SpreadView, gates: SpreadGates): SpreadScene {
  const home = homeTown(state, seat);
  const paused = hasEndedTurn(state, seat) ? `You have ended turn ${state.turn}` : null;
  const rail: RailUnit[] = [];
  for (const [type, byTown] of gates) {
    const def = unitDef(type);
    const item: PurchasableItem = { kind: 'unit', id: type };
    const price = home === undefined ? null : (explainPurchaseCost(state, seat, home.id, item, 'faith')?.total ?? null);
    const answers = [...byTown.values()];
    const anyOpen = answers.some((gate) => gate.refusal === null);
    const allShort = answers.length > 0 && answers.every((gate) => gate.refusal !== null && gate.short);
    const homeGate = home === undefined ? undefined : byTown.get(home.id);
    const shut = anyOpen || allShort ? null : (homeGate?.refusal ?? answers[0]?.refusal ?? 'You hold no town to call it in');
    rail.push({
      type,
      name: def.name,
      says: unitSays(type),
      badge: unitBadge(type),
      charges: def.charges ?? null,
      price,
      held: view.held === type,
      short: allShort,
      shut,
    });
  }

  let open: Map<number, string | null> | null = null;
  if (view.held !== null) {
    open = new Map();
    const byTown = gates.get(view.held) ?? new Map<number, TownGate>();
    for (const town of world.towns) {
      if (!town.mine) continue;
      open.set(town.id, paused ?? byTown.get(town.id)?.refusal ?? null);
    }
  }

  let card: SpreadCard;
  const heldUnit = view.held === null ? undefined : rail.find((unit) => unit.type === view.held);
  const selected = view.selected === null ? undefined : world.towns.find((town) => town.id === view.selected);
  if (heldUnit !== undefined) {
    card = { kind: 'held', unit: heldUnit, say: view.news !== null && view.news.called === null ? view.news.say : null };
  } else if (selected !== undefined) {
    // A town of yours offers every unit some town could call, at this town's
    // price, with this town's refusal.
    const calls = selected.mine
      ? rail
          .filter((unit) => unit.shut === null)
          .map((unit) => ({
            type: unit.type,
            name: unit.name,
            price: explainPurchaseCost(state, seat, selected.id, unitItem(unit.type), 'faith')?.total ?? null,
            refusal: paused ?? gates.get(unit.type)?.get(selected.id)?.refusal ?? null,
          }))
          .filter((call) => call.price !== null)
      : [];
    card = { kind: 'town', town: selected, pressure: world.pressure.get(selected.id) ?? [], calls, news: view.news };
  } else if (world.religion !== null) {
    const ours = world.towns.filter((town) => town.mine);
    const follow = ours.filter((town) => town.majority === world.religion!.id).length;
    const undecided = ours.filter((town) => town.majority === null).length;
    card = {
      kind: 'rest',
      name: world.religion.name,
      total: ours.length,
      follow,
      undecided,
      rival: ours.length - follow - undecided,
    };
  } else {
    const blocker = foundReligionError(state, seat);
    card = { kind: 'none', founded: world.founded, cap: world.cap, say: blocker ?? SPREAD_WORDS.callProphet, wanting: blocker !== null };
  }

  // The prophet founds the religion where its holy site goes up: while it is
  // held by a seat with no religion, a town's reach is drawn as the pointer
  // finds it (the chart does that; the scene says whether it may).
  const prophetHeld = heldUnit !== undefined && unitDef(heldUnit.type).prophesies === true && world.religion === null;
  const rails = new Set(railTypes());
  const inField = state.units.filter((unit) => unit.ownerId === seat && rails.has(unit.type)).length;
  return { rail, card, open, paused, reach: prophetHeld ? -1 : null, inField };
}

/** How far a holy site presses, in hexes, for a seat that would found the religion. */
export function siteRangeFor(state: GameState, seat: number): number {
  return RULES.religion.siteRange + cardPressureRule(state, seat, 'siteRange');
}

// --- the chart ----------------------------------------------------------------------------

/** What the chart calls out to. The sheet owns every one. */
export interface SpreadChartHandlers {
  /** A town's mark was pressed. */
  town: (cityId: number) => void;
}

export interface SpreadChart {
  readonly root: HTMLElement;
  /** Builds the land, the lines and the towns, only when what they show changed. */
  setWorld(state: GameState, world: SpreadWorld): void;
  /** Patches how each town and line looks for this conversation. Builds nothing. */
  setScene(world: SpreadWorld, scene: SpreadScene, view: SpreadView): void;
  /** Measures the chart, and fits it the first time it has a size. */
  place(): void;
  /** Frames the seat's own towns. */
  fitTowns(): void;
  /** Frames the whole explored ground. */
  fitWorld(): void;
  zoomBy(factor: number): void;
  /** + and = zoom in, - zooms out, 0 frames your towns; the arrows pan while the chart has the keyboard. */
  handleKey(event: KeyboardEvent): boolean;
  readonly view: ChartView;
  /** How long the last build of the land took, in milliseconds (0 when it came from the cache). */
  readonly buildMs: number;
  dispose(): void;
}

const SVG = 'http://www.w3.org/2000/svg';
/** The most pixels a hex is ever drawn at, and the most a fit uses. */
const MAX_K = 64;
const FIT_MAX_K = 44;
/** Room round the framed towns, in hexes. */
const FRAME_PAD = 2.8;
/** The pixels a press may move before it is a drag. */
const DRAG_SLOP = 5;
const KEY_ZOOM = 1.3;
const WHEEL_ZOOM = 0.0018;
/** From this many pixels a hex, every town is named. */
const NAMED_FROM_K = 16;

/** The land's outlines, kept while the explored ground and the towns are unchanged. */
let landCache: { key: string; land: string; known: string; ms: number } | null = null;

/** What the land is drawn from, as one key: one sweep of the explored ground. */
function landKey(state: GameState, seat: number, seam: number, ground: Uint8Array, towns: readonly ChartTown[]): string {
  let a = 0;
  for (let index = 0; index < ground.length; index += 1) a = (Math.imul(a, 31) + ground[index]! * 7 + index) | 0;
  const t = towns.map((town) => `${town.id}.${town.col}.${town.row}`).join(',');
  return `${seat}|${state.map.seed}|${state.map.width}x${state.map.height}|${seam}|${a}|${t}`;
}

/** The land and the explored ground as path data, from the cache or built now. */
function landPaths(state: GameState, seat: number, seam: number): { land: string; known: string; ms: number } {
  const ground = chartGround(state, seat);
  const towns = chartTowns(state, seat);
  const key = landKey(state, seat, seam, ground, towns);
  if (landCache !== null && landCache.key === key) return { ...landCache, ms: 0 };
  const started = typeof performance === 'undefined' ? 0 : performance.now();
  const { shape } = worldShape(state, seat, seam, ground, towns, []);
  const ms = typeof performance === 'undefined' ? 0 : performance.now() - started;
  landCache = { key, land: loopsPath(shape.land), known: loopsPath(shape.known), ms };
  return landCache;
}

function round(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/** A gentle curve from one town to another, bent to its left so two opposite lines part. */
export function linePathData(a: ChartPoint, b: ChartPoint): string {
  const bend = 0.07;
  const cx = (a.x + b.x) / 2 + (b.y - a.y) * bend;
  const cy = (a.y + b.y) / 2 - (b.x - a.x) * bend;
  return `M${round(a.x)} ${round(a.y)}Q${round(cx)} ${round(cy)} ${round(b.x)} ${round(b.y)}`;
}

/** A line's width in pixels: thicker for more pressure. */
export function lineWidth(total: number): number {
  return Math.min(7, Math.max(1, 0.6 + total * 0.4));
}

/** A town mark's size in pixels at the usual zoom: larger for more citizens. */
export function markSize(population: number | null): number {
  return 13 + Math.sqrt(Math.max(1, population ?? 1)) * 6.2;
}

/** The star's size in pixels at the usual zoom: larger for more followers. */
export function starSize(followers: number, mark: number): number {
  if (followers <= 0) return 0;
  return Math.min(mark - 7, 8 + Math.sqrt(followers) * 7);
}

/** One town's mark: the ring, the star, the eight points of a holy city, and the name. */
export function drawTownMark(town: SpreadTown, onPress: (cityId: number) => void): HTMLButtonElement {
  const mark = element('button', town.mine ? 'sp-town is-mine' : 'sp-town');
  mark.type = 'button';
  mark.dataset.town = String(town.id);
  mark.dataset.key = `town:${town.id}`;
  if (town.holyOf !== null) mark.classList.add('is-holy');
  const d = markSize(town.population);
  mark.style.setProperty('--x', round(town.x));
  mark.style.setProperty('--y', round(town.y));
  mark.style.setProperty('--d', round(d));
  mark.style.setProperty('--ring', town.ring);
  mark.setAttribute('aria-label', town.label);
  const halo = element('span', 'sp-halo');
  halo.setAttribute('aria-hidden', 'true');
  mark.append(halo);
  const g = starSize(town.starFollowers, d);
  if (g > 0) {
    mark.style.setProperty('--g', round(g));
    mark.style.setProperty('--star', town.star ?? 'rgba(247, 242, 225, 0.55)');
    if (town.holyOf !== null) {
      const cross = element('span', 'sp-star is-cross');
      cross.setAttribute('aria-hidden', 'true');
      mark.append(cross);
    }
    const star = element('span', 'sp-star');
    star.setAttribute('aria-hidden', 'true');
    mark.append(star);
  } else {
    const dot = element('span', 'sp-dot');
    dot.setAttribute('aria-hidden', 'true');
    mark.append(dot);
  }
  const name = element('span', 'sp-name', town.name);
  name.setAttribute('aria-hidden', 'true');
  mark.append(name);
  mark.addEventListener('click', () => onPress(town.id));
  return mark;
}

/** A mission mark's size in pixels at the usual zoom: smaller than any town's. */
export const MISSION_MARK_SIZE = 14;

/**
 * One mission's mark: a small cross in its religion's colour on a dark disc,
 * at the upper right of its town. Distinct from a town's ring and star. It takes no press; a
 * hover prints its one line (`SpreadMission.label`).
 */
export function drawMissionMark(mission: SpreadMission): HTMLElement {
  const mark = element('span', 'sp-mission');
  mark.dataset.mission = mission.key;
  mark.dataset.key = mission.key;
  mark.setAttribute('role', 'img');
  mark.setAttribute('aria-label', mission.label);
  mark.style.setProperty('--x', round(mission.x));
  mark.style.setProperty('--y', round(mission.y));
  mark.style.setProperty('--slot', String(mission.slot));
  mark.style.setProperty('--d', String(MISSION_MARK_SIZE));
  mark.style.setProperty('--ink', mission.ink);
  const cross = element('i', 'sp-mission-cross');
  cross.setAttribute('aria-hidden', 'true');
  mark.append(cross);
  return mark;
}

/** The legend at the chart's top left. */
function drawKey(): HTMLElement {
  const key = element('div', 'sp-key');
  key.setAttribute('aria-hidden', 'true');
  const own = element('span', 'sp-key-item');
  own.append(element('i', 'sp-key-ring'), document.createTextNode(SPREAD_WORDS.keyOwn));
  const star = element('span', 'sp-key-item');
  star.append(element('i', 'sp-key-star'), document.createTextNode(SPREAD_WORDS.keyStar));
  const mission = element('span', 'sp-key-item');
  mission.append(element('i', 'sp-key-mission'), document.createTextNode(SPREAD_WORDS.keyMission));
  key.append(own, star, mission, element('span', 'sp-key-item', SPREAD_WORDS.keyLine));
  return key;
}

/**
 * The chart: made once for the sheet, and kept across paints. `setWorld`
 * builds only when the world's key changed; `setScene` only toggles classes.
 */
export function createSpreadChart(handlers: SpreadChartHandlers): SpreadChart {
  const root = element('div', 'sp-stage');
  root.tabIndex = -1;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Chart of religious pressure. Plus and minus zoom, zero shows your towns, the arrows move the chart.');
  const layer = element('div', 'sp-world');
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'sp-svg');
  svg.setAttribute('aria-hidden', 'true');
  const marks = element('div', 'sp-towns');
  const reach = element('div', 'sp-reach');
  reach.hidden = true;
  layer.append(svg, reach, marks);
  const tip = element('div', 'sp-tip');
  tip.hidden = true;
  tip.setAttribute('role', 'status');
  const zooms = element('div', 'sp-zoom');
  zooms.setAttribute('role', 'group');
  zooms.setAttribute('aria-label', 'The chart’s view');
  const zoomButton = (text: string, label: string, key: string): HTMLButtonElement => {
    const button = element('button', 'sp-zoom-button', text);
    button.type = 'button';
    button.dataset.key = key;
    button.setAttribute('aria-label', label);
    return button;
  };
  const zoomIn = zoomButton('+', 'Zoom in', 'zoom:in');
  const zoomOut = zoomButton('−', 'Zoom out', 'zoom:out');
  const fitMine = zoomButton(SPREAD_WORDS.yourTowns, SPREAD_WORDS.yourTowns, 'zoom:towns');
  const fitAll = zoomButton(SPREAD_WORDS.knownWorld, SPREAD_WORDS.knownWorld, 'zoom:world');
  zooms.append(zoomIn, zoomOut, fitMine, fitAll);
  root.append(layer, drawKey(), zooms, tip);

  let world: SpreadWorld | null = null;
  let builtKey: string | null = null;
  let lastBuild = 0;
  let view: ChartView = { k: 30, tx: 0, ty: 0 };
  let size = { width: 0, height: 0 };
  /** Which framing the view shows, or `null` once the player moved it. */
  let framing: 'towns' | 'world' | null = 'towns';
  let fitted = false;
  const markOf = new Map<number, HTMLButtonElement>();
  const missionMarkOf = new Map<string, HTMLElement>();
  const lineOf = new Map<string, SVGPathElement>();
  let linesByIndex: SpreadLine[] = [];
  let scene: SpreadScene | null = null;
  let held: UnitTypeId | null = null;
  let reachRange = 0;

  function measure(): boolean {
    const width = root.clientWidth || 0;
    const height = root.clientHeight || 0;
    if (width === size.width && height === size.height) return false;
    size = { width, height };
    return true;
  }

  function limits(): { min: number; max: number } {
    const all = world === null ? 8 : fitView(world.bounds, size, FIT_MAX_K).k;
    return { min: Math.min(all, MAX_K) * 0.8, max: MAX_K };
  }

  /** Places the SVG over the explored ground at this zoom, and the layer at the view. */
  function applyView(zoomed: boolean): void {
    layer.style.transform = `translate(${round(view.tx)}px, ${round(view.ty)}px)`;
    if (!zoomed || world === null) return;
    const { x0, y0, x1, y1 } = world.bounds;
    const pad = 4;
    const bx0 = x0 - pad;
    const by0 = y0 - pad;
    const bw = x1 - x0 + pad * 2;
    const bh = y1 - y0 + pad * 2;
    svg.setAttribute('viewBox', `${round(bx0)} ${round(by0)} ${round(bw)} ${round(bh)}`);
    svg.setAttribute('width', round(bw * view.k));
    svg.setAttribute('height', round(bh * view.k));
    svg.style.left = `${round(bx0 * view.k)}px`;
    svg.style.top = `${round(by0 * view.k)}px`;
    layer.style.setProperty('--k', round(view.k));
    layer.style.setProperty('--mk', round(Math.min(1.15, Math.max(0.55, view.k / 30))));
    root.classList.toggle('is-near', view.k >= NAMED_FROM_K);
    if (!reach.hidden) placeReach();
  }

  function setView(next: ChartView, byPlayer: boolean): void {
    const zoomed = next.k !== view.k;
    view = next;
    if (byPlayer) framing = null;
    applyView(zoomed || !fitted);
  }

  /** The view that frames these towns with room round them. */
  function frameOf(towns: readonly SpreadTown[]): ChartView {
    if (world === null) return view;
    if (towns.length === 0) return fitView(world.bounds, size, FIT_MAX_K);
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const town of towns) {
      x0 = Math.min(x0, town.x);
      y0 = Math.min(y0, town.y);
      x1 = Math.max(x1, town.x);
      y1 = Math.max(y1, town.y);
    }
    return fitView({ x0: x0 - FRAME_PAD, y0: y0 - FRAME_PAD, x1: x1 + FRAME_PAD, y1: y1 + FRAME_PAD }, size, FIT_MAX_K, 8);
  }

  function frame(which: 'towns' | 'world'): void {
    measure();
    if (world === null || size.width === 0) {
      framing = which;
      return;
    }
    const next = which === 'towns' ? frameOf(world.towns.filter((town) => town.mine)) : fitView(world.bounds, size, FIT_MAX_K);
    view = next;
    framing = which;
    fitted = true;
    applyView(true);
    fitMine.setAttribute('aria-pressed', String(which === 'towns'));
    fitAll.setAttribute('aria-pressed', String(which === 'world'));
  }

  function zoomBy(factor: number): void {
    measure();
    setView(zoomView(view, factor, { x: size.width / 2, y: size.height / 2 }, limits()), true);
    fitMine.setAttribute('aria-pressed', 'false');
    fitAll.setAttribute('aria-pressed', 'false');
  }

  /** Builds the land, the lines and the towns. Only when the world's key changed. */
  function build(state: GameState, next: SpreadWorld): void {
    const paths = landPaths(state, next.seat, next.seam);
    lastBuild = paths.ms;
    const pointOf = new Map<number, ChartPoint>(next.towns.map((town) => [town.id, { x: town.x, y: town.y }]));
    linesByIndex = [];
    const drawn: string[] = [];
    const hits: string[] = [];
    // Thin lines under thick ones, so a strong line is never hidden.
    const order = [...next.lines].sort((a, b) => a.total - b.total || (a.key < b.key ? -1 : 1));
    for (const line of order) {
      const a = pointOf.get(line.from);
      const b = pointOf.get(line.to);
      if (a === undefined || b === undefined) continue;
      const d = linePathData(a, b);
      const index = linesByIndex.length;
      linesByIndex.push(line);
      drawn.push(
        `<path class="sp-line" data-line="${index}" data-to="${line.to}" data-source="${line.from}" data-religion="${line.religion}" d="${d}" style="stroke:${line.ink};stroke-width:${round(lineWidth(line.total))}px"/>`,
      );
      hits.push(`<path class="sp-hit" data-line="${index}" d="${d}"/>`);
    }
    svg.innerHTML =
      `<defs><clipPath id="sp-known" clipPathUnits="userSpaceOnUse"><path clip-rule="evenodd" d="${paths.known}"/></clipPath></defs>` +
      `<g clip-path="url(#sp-known)"><path class="sp-land" fill-rule="evenodd" d="${paths.land}"/>` +
      `<path class="sp-coast is-wide" d="${paths.land}"/><path class="sp-coast" d="${paths.land}"/></g>` +
      `<g class="sp-lines">${drawn.join('')}</g><g class="sp-hits">${hits.join('')}</g>`;
    lineOf.clear();
    for (const path of svg.querySelectorAll<SVGPathElement>('.sp-line')) {
      const line = linesByIndex[Number(path.dataset.line)];
      if (line !== undefined) lineOf.set(line.key, path);
    }
    markOf.clear();
    missionMarkOf.clear();
    const nodes: HTMLElement[] = [];
    for (const town of next.towns) {
      const mark = drawTownMark(town, handlers.town);
      // Reuse the chart's own pressure ledger, including local and unseen contributions.
      const incoming = next.pressure.get(town.id) ?? [];
      mark.dataset.pressure = String(incoming.reduce((sum, row) => sum + row.total, 0));
      markOf.set(town.id, mark);
      nodes.push(mark);
    }
    // The missions last, so a cross is drawn over the edge of its town's ring.
    for (const mission of next.missions) {
      const mark = drawMissionMark(mission);
      missionMarkOf.set(mission.key, mark);
      nodes.push(mark);
    }
    marks.replaceChildren(...nodes);
    builtKey = next.key;
  }

  function setWorld(state: GameState, next: SpreadWorld): void {
    const fresh = world === null || world.seat !== next.seat;
    world = next;
    reachRange = siteRangeFor(state, next.seat);
    if (builtKey !== next.key) build(state, next);
    if (fresh) {
      fitted = false;
      framing = 'towns';
    }
    applyView(true);
  }

  function setScene(next: SpreadWorld, nextScene: SpreadScene, nextView: SpreadView): void {
    scene = nextScene;
    held = nextView.held;
    const open = nextScene.open;
    const religion = nextView.religion;
    const touches = new Set<number>();
    if (religion !== null) {
      for (const line of next.lines) {
        if (line.religion !== religion) continue;
        touches.add(line.from);
        touches.add(line.to);
      }
    }
    for (const town of next.towns) {
      const mark = markOf.get(town.id);
      if (mark === undefined) continue;
      const refusal = open === null ? undefined : open.get(town.id);
      let dim = false;
      if (open !== null) dim = !town.mine || refusal !== null;
      else if (religion !== null) dim = !touches.has(town.id) && town.majority !== religion && !town.followers.some((one) => one.religion === religion);
      mark.classList.toggle('is-dim', dim);
      mark.classList.toggle('is-open', open !== null && town.mine && refusal === null);
      mark.classList.toggle('is-sel', nextView.selected === town.id);
      const refused = nextView.news !== null && nextView.news.refused === town.id;
      mark.classList.toggle('is-refused', false);
      if (refused) {
        // Read the width so the shake starts again on a second refusal.
        void mark.offsetWidth;
        mark.classList.add('is-refused');
      }
      mark.classList.toggle('is-called', nextView.news?.called?.cityId === town.id);
      const reason = open !== null && town.mine && refusal !== null && refusal !== undefined ? `. ${refusal}` : '';
      mark.setAttribute('aria-label', `${town.label}${reason}`);
      mark.setAttribute('aria-pressed', String(nextView.selected === town.id));
    }
    // A mission dims as a foreign town does while a unit is held, and when
    // another religion's lines alone are shown.
    for (const mission of next.missions) {
      const mark = missionMarkOf.get(mission.key);
      if (mark === undefined) continue;
      mark.classList.toggle('is-dim', open !== null || (religion !== null && mission.religion !== religion));
    }
    for (const [key, path] of lineOf) {
      const line = linesByIndex[Number(path.dataset.line)];
      if (line === undefined) continue;
      path.classList.toggle('is-on', nextView.selected !== null && (line.from === nextView.selected || line.to === nextView.selected));
      path.classList.toggle('is-off', religion !== null && line.religion !== religion);
      void key;
    }
    root.classList.toggle('is-holding', open !== null);
    if (nextScene.reach === null) reach.hidden = true;
  }

  // --- the reach of a holy site, while the first prophet is held ----------------

  let reachTown: number | null = null;
  function placeReach(): void {
    const town = world?.towns.find((one) => one.id === reachTown);
    if (town === undefined) return;
    const r = reachRange * view.k;
    reach.style.width = `${round(r * 2)}px`;
    reach.style.height = `${round(r * 2)}px`;
    reach.style.transform = `translate(${round(town.x * view.k - r)}px, ${round(town.y * view.k - r)}px)`;
  }
  function showReach(cityId: number | null): void {
    const allowed = scene?.reach !== null && scene?.reach !== undefined && cityId !== null && scene.open?.get(cityId) === null;
    reachTown = allowed ? cityId : null;
    reach.hidden = !allowed;
    if (allowed) placeReach();
  }

  // --- the tip --------------------------------------------------------------------------

  function tipWordsForTown(cityId: number, totalPressure: number): { text: string; wanting: boolean } | null {
    const town = world?.towns.find((one) => one.id === cityId);
    if (town === undefined || world === null) return null;
    if (held !== null && scene?.open !== null && scene?.open !== undefined) {
      if (!town.mine) return { text: SPREAD_WORDS.foreignTown, wanting: false };
      const refusal = scene.open.get(cityId) ?? null;
      if (refusal !== null) return { text: refusal, wanting: true };
      const unit = scene.rail.find((one) => one.type === held);
      const price = unit?.price === null || unit === undefined ? '' : ` · ${netFigure(unit.price)} faith`;
      return { text: `${unitDef(held).purchase?.verb ?? unitDef(held).name} in ${town.name}${price}`, wanting: false };
    }
    const rows = world.pressure.get(cityId) ?? [];
    const focus = world.religion?.id ?? town.majority;
    const row = rows.find((one) => one.religion === focus);
    if (row !== undefined && row.following + row.total > 0) {
      const who = world.religion !== null && row.religion === world.religion.id ? 'you' : row.name;
      const press = totalPressure > row.total
        ? ` · ${netFigure(row.total)} of ${netFigure(totalPressure)} pressure`
        : totalPressure > 0 ? ` · ${signedPressure(totalPressure)} pressure` : '';
      return { text: `${town.name} · ${row.following} of ${town.population} follow ${who}${press}`, wanting: false };
    }
    const pressure = totalPressure > 0 ? ` · ${signedPressure(totalPressure)} pressure` : '';
    return { text: `${town.name} · ${citizensWords(town.population)}${pressure}`, wanting: false };
  }

  function showTip(text: string, wanting: boolean, x: number, y: number): void {
    tip.textContent = text;
    tip.classList.toggle('is-wanting', wanting);
    tip.hidden = false;
    const half = (tip.offsetWidth || 0) / 2 + 6;
    const left = Math.max(half, Math.min(size.width - half, x));
    tip.style.transform = `translate(${round(left)}px, ${round(Math.max(30, y))}px) translate(-50%, -100%)`;
  }

  function hideTip(): void {
    tip.hidden = true;
  }

  function local(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const box = root.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function onPointerOver(event: PointerEvent): void {
    if (drag?.dragging === true) return;
    const target = event.target as Element | null;
    const hit = target?.closest?.('.sp-hit') as SVGPathElement | null;
    if (hit !== null && hit !== undefined) {
      const line = linesByIndex[Number(hit.dataset.line)];
      const from = world?.towns.find((town) => town.id === line?.from)?.name;
      const to = world?.towns.find((town) => town.id === line?.to);
      if (line === undefined || from === undefined || to === undefined) return;
      const all = line.parts.length > 1 ? ` · ${signedPressure(line.total)} in all` : '';
      const at = local(event);
      showTip(`${from} → ${to.name} · ${partWords(line.parts)}${all}`, false, at.x, at.y - 14);
      lineOf.get(line.key)?.classList.add('is-hover');
      return;
    }
    const mark = target?.closest?.('.sp-town') as HTMLElement | null;
    if (mark !== null && mark !== undefined) {
      townTip(mark);
      return;
    }
    const mission = target?.closest?.('.sp-mission') as HTMLElement | null;
    if (mission !== null && mission !== undefined) missionTip(mission);
  }

  function missionTip(mark: HTMLElement): void {
    const mission = world?.missions.find((one) => one.key === mark.dataset.mission);
    if (mission === undefined) return;
    const box = mark.getBoundingClientRect();
    const stage = root.getBoundingClientRect();
    showTip(mission.label, false, box.left + box.width / 2 - stage.left, box.top - stage.top - 8);
  }

  function townTip(mark: HTMLElement): void {
    const cityId = Number(mark.dataset.town);
    const words = tipWordsForTown(cityId, Number(mark.dataset.pressure));
    if (words === null) return;
    const box = mark.getBoundingClientRect();
    const stage = root.getBoundingClientRect();
    showTip(words.text, words.wanting, box.left + box.width / 2 - stage.left, box.top - stage.top - 8);
    if (scene?.reach !== null && scene?.reach !== undefined) showReach(cityId);
  }

  function onPointerOut(event: PointerEvent): void {
    const target = event.target as Element | null;
    const hit = target?.closest?.('.sp-hit') as SVGPathElement | null;
    if (hit !== null && hit !== undefined) {
      const line = linesByIndex[Number(hit.dataset.line)];
      if (line !== undefined) lineOf.get(line.key)?.classList.remove('is-hover');
    }
    const related = event.relatedTarget as Node | null;
    if (target !== null && related !== null && (target as Element).closest?.('.sp-town, .sp-mission, .sp-hit')?.contains(related)) return;
    hideTip();
    if (reachTown !== null) showReach(null);
  }

  function onFocusIn(event: FocusEvent): void {
    const mark = (event.target as Element | null)?.closest?.('.sp-town') as HTMLElement | null;
    if (mark !== null && mark !== undefined) townTip(mark);
  }

  function onFocusOut(): void {
    hideTip();
  }

  // --- the pointer: drag to pan, wheel to zoom ---------------------------------------

  let drag: { x: number; y: number; view: ChartView; dragging: boolean; id: number } | null = null;
  let swallowClick = false;

  function onPointerDown(event: PointerEvent): void {
    if ((event.target as Element | null)?.closest?.('.sp-zoom')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const at = local(event);
    drag = { x: at.x, y: at.y, view, dragging: false, id: event.pointerId };
  }

  function onPointerMove(event: PointerEvent): void {
    if (drag === null || event.pointerId !== drag.id) return;
    const at = local(event);
    const dx = at.x - drag.x;
    const dy = at.y - drag.y;
    if (!drag.dragging && Math.hypot(dx, dy) < DRAG_SLOP) return;
    if (!drag.dragging) {
      drag.dragging = true;
      root.classList.add('is-dragging');
      root.setPointerCapture?.(event.pointerId);
      hideTip();
    }
    setView({ k: drag.view.k, tx: drag.view.tx + dx, ty: drag.view.ty + dy }, true);
  }

  function onPointerUp(event: PointerEvent): void {
    if (drag === null || event.pointerId !== drag.id) return;
    if (drag.dragging) {
      swallowClick = true;
      fitMine.setAttribute('aria-pressed', 'false');
      fitAll.setAttribute('aria-pressed', 'false');
    }
    drag = null;
    root.classList.remove('is-dragging');
  }

  function onClickCapture(event: MouseEvent): void {
    if (!swallowClick) return;
    swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function onWheel(event: WheelEvent): void {
    event.preventDefault();
    measure();
    const scale = event.deltaMode === 1 ? 16 : 1;
    const factor = Math.exp(-event.deltaY * scale * WHEEL_ZOOM);
    setView(zoomView(view, factor, local(event), limits()), true);
    fitMine.setAttribute('aria-pressed', 'false');
    fitAll.setAttribute('aria-pressed', 'false');
  }

  function handleKey(event: KeyboardEvent): boolean {
    if (event.metaKey || event.ctrlKey || event.altKey) return false;
    if (event.key === '+' || event.key === '=') {
      zoomBy(KEY_ZOOM);
      return true;
    }
    if (event.key === '-' || event.key === '_') {
      zoomBy(1 / KEY_ZOOM);
      return true;
    }
    if (event.key === '0') {
      frame('towns');
      return true;
    }
    if (document.activeElement === root && event.key.startsWith('Arrow')) {
      const step = 60;
      const dx = event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0;
      const dy = event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0;
      setView({ k: view.k, tx: view.tx + dx, ty: view.ty + dy }, true);
      return true;
    }
    return false;
  }

  const onZoomIn = (): void => zoomBy(KEY_ZOOM);
  const onZoomOut = (): void => zoomBy(1 / KEY_ZOOM);
  const onFitMine = (): void => frame('towns');
  const onFitAll = (): void => frame('world');
  zoomIn.addEventListener('click', onZoomIn);
  zoomOut.addEventListener('click', onZoomOut);
  fitMine.addEventListener('click', onFitMine);
  fitAll.addEventListener('click', onFitAll);
  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('pointermove', onPointerMove);
  root.addEventListener('pointerup', onPointerUp);
  root.addEventListener('pointercancel', onPointerUp);
  root.addEventListener('pointerover', onPointerOver);
  root.addEventListener('pointerout', onPointerOut);
  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('focusout', onFocusOut);
  root.addEventListener('click', onClickCapture, true);
  root.addEventListener('wheel', onWheel, { passive: false });

  // A resize (the sheet opening, the window changing) keeps a view the player
  // chose and frames again one they did not.
  const resize =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => {
          if (!measure()) return;
          if (framing !== null || !fitted) frame(framing ?? 'towns');
          else applyView(false);
        });
  resize?.observe(root);

  return {
    root,
    setWorld,
    setScene,
    place(): void {
      measure();
      if (!fitted && size.width > 0) frame(framing ?? 'towns');
      else applyView(true);
    },
    fitTowns: () => frame('towns'),
    fitWorld: () => frame('world'),
    zoomBy,
    handleKey,
    get view(): ChartView {
      return view;
    },
    get buildMs(): number {
      return lastBuild;
    },
    dispose(): void {
      zoomIn.removeEventListener('click', onZoomIn);
      zoomOut.removeEventListener('click', onZoomOut);
      fitMine.removeEventListener('click', onFitMine);
      fitAll.removeEventListener('click', onFitAll);
      root.removeEventListener('pointerdown', onPointerDown);
      root.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerup', onPointerUp);
      root.removeEventListener('pointercancel', onPointerUp);
      root.removeEventListener('pointerover', onPointerOver);
      root.removeEventListener('pointerout', onPointerOut);
      root.removeEventListener('focusin', onFocusIn);
      root.removeEventListener('focusout', onFocusOut);
      root.removeEventListener('click', onClickCapture, true);
      root.removeEventListener('wheel', onWheel);
      resize?.disconnect();
      markOf.clear();
      missionMarkOf.clear();
      lineOf.clear();
      root.remove();
    },
  };
}

// --- the side: the rail, the card, the world's religions ------------------------------------

/** What the side calls out to. */
export interface SpreadSideHandlers {
  /** A portrait was pressed: hold it, or let it go if it is held. */
  pick: (type: UnitTypeId) => void;
  /** A "call here" chip on a town's card was pressed. */
  callHere: (cityId: number, type: UnitTypeId) => void;
  /** A row of the world's religions was pressed: show only its lines, or all again. */
  filter: (religion: number) => void;
}

/** The charges as pips. */
function pips(count: number): HTMLElement {
  const box = element('span', 'sp-pips');
  box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i += 1) box.append(element('i'));
  return box;
}

/** A price in faith, in its ink, with its mark. */
function faithFigure(amount: number, className = 'rt-fig is-lit'): HTMLElement {
  const span = element('span', className);
  span.dataset.voice = 'faith';
  span.append(element('b', '', netFigure(amount)), yieldMarkNode('faith'));
  return span;
}

/** A unit's portrait: the board badge on a parchment medal. */
function medal(unit: { badge: string; name: string }): HTMLElement {
  const box = element('span', 'sp-medal');
  box.setAttribute('aria-hidden', 'true');
  box.style.setProperty('--badge', `url("${unit.badge}")`);
  return box;
}

/** One portrait on the rail. */
function drawPortrait(unit: RailUnit, handlers: SpreadSideHandlers): HTMLButtonElement {
  const classes = ['sp-unit'];
  if (unit.held) classes.push('is-held');
  if (unit.shut !== null) classes.push('is-shut');
  const button = element('button', classes.join(' '));
  button.type = 'button';
  button.dataset.key = `unit:${unit.type}`;
  button.dataset.unit = unit.type;
  button.setAttribute('aria-pressed', String(unit.held));
  const priceWords = unit.price === null ? '' : `, ${unit.price} faith`;
  const chargeWords = unit.charges === null ? '' : `, ${unit.charges} ${unit.charges === 1 ? 'charge' : 'charges'}`;
  button.setAttribute('aria-label', `${unit.name}${priceWords}${chargeWords}${unit.shut === null ? '' : `. ${unit.shut}`}`);
  button.title = unit.shut ?? `${unit.name}: ${unit.says}`;
  button.append(medal(unit), element('span', 'sp-unit-name', unit.name));
  const foot = element('span', 'sp-unit-foot');
  if (unit.charges !== null) foot.append(pips(unit.charges));
  if (unit.price !== null) foot.append(faithFigure(unit.price, unit.short ? 'rt-fig is-lit is-wanting' : 'rt-fig is-lit'));
  button.append(foot);
  button.addEventListener('click', () => handlers.pick(unit.type));
  return button;
}

function drawRail(scene: SpreadScene, handlers: SpreadSideHandlers): HTMLElement {
  const rail = element('section', 'sp-rail');
  rail.setAttribute('aria-label', 'The religious units');
  const head = element('h3', 'sp-head', SPREAD_WORDS.railTitle);
  head.append(element('small', 'sp-head-note', SPREAD_WORDS.railHint));
  rail.append(head);
  const run = element('div', 'sp-run');
  for (const unit of scene.rail) run.append(drawPortrait(unit, handlers));
  rail.append(run);
  return rail;
}

/** The card's sub-line under a name. */
function sub(text: string, extra = ''): HTMLElement {
  return element('p', extra === '' ? 'sp-sub' : `sp-sub ${extra}`, text);
}

function appendPressure(card: HTMLElement, pressure: TownPressure[]): void {
  if (pressure.length === 0) {
    card.append(sub(SPREAD_WORDS.nothingPresses));
  } else {
    const rows = element('ul', 'sp-rows');
    for (const row of pressure) {
      const line = element('li', 'sp-row');
      const dot = element('i', 'sp-dot-ink');
      dot.style.setProperty('--c', row.ink);
      line.append(dot, element('span', 'sp-row-name', `${row.name} · ${row.following}`));
      line.append(element('b', 'sp-row-figure', row.total > 0 ? signedPressure(row.total) : '0'));
      rows.append(line);
      for (const source of row.sources) {
        const from = element('li', 'sp-from');
        from.append(element('span', '', source.from), element('span', '', source.words));
        rows.append(from);
      }
      for (const extra of row.extras) {
        const from = element('li', 'sp-from');
        from.append(element('span', '', extra.source), element('span', '', signedPressure(extra.amount)));
        rows.append(from);
      }
    }
    card.append(rows);
  }
}

/** Hover reads the published ledger only, without recomputing any purchase gates. */
export function drawPressurePreview(world: SpreadWorld, cityId: number, view: SpreadView): HTMLElement | null {
  if (view.held !== null) return null;
  const town = world.towns.find(t => t.id === cityId);
  if (town === undefined) return null;
  const pressure = (world.pressure.get(cityId) ?? []).filter(row =>
    (view.religion === null || row.religion === view.religion) && (row.total > 0 || row.sources.length > 0 || row.extras.length > 0)
  );
  const preview = element('section', 'sp-card sp-preview');
  preview.append(element('h3', 'sp-card-title', town.name));
  appendPressure(preview, pressure);
  return preview;
}

function drawCard(world: SpreadWorld, scene: SpreadScene, handlers: SpreadSideHandlers): HTMLElement {
  const card = element('section', 'sp-card');
  card.setAttribute('aria-live', 'polite');
  const info = scene.card;
  if (info.kind === 'held') {
    card.append(element('h3', 'sp-card-title', info.unit.name));
    if (info.unit.says !== '') card.append(sub(info.unit.says));
    const needs = element('div', 'sp-needs');
    const words = element('span', 'sp-needs-words');
    words.append(document.createTextNode(SPREAD_WORDS.pressTown), element('br'), element('span', 'sp-faint', SPREAD_WORDS.escape));
    needs.append(medal(info.unit), words);
    card.append(needs);
    if (info.say !== null) card.append(sub(info.say, 'is-wanting'));
    return card;
  }
  if (info.kind === 'rest') {
    card.append(element('h3', 'sp-card-title', info.name));
    card.append(sub(`of your ${info.total} ${info.total === 1 ? 'town' : 'towns'}`));
    const three = element('div', 'sp-three');
    if (info.total > 0) {
      three.style.setProperty('--follow-share', `${(100 * info.follow) / info.total}%`);
      three.style.setProperty('--rival-share', `${(100 * info.rival) / info.total}%`);
    }
    const cell = (value: number, label: string, extra: string): HTMLElement => {
      const box = element('div', `sp-three-cell ${extra}`);
      box.append(element('b', '', String(value)), element('span', '', label));
      return box;
    };
    three.append(
      cell(info.follow, SPREAD_WORDS.follow, 'is-follow'),
      cell(info.undecided, SPREAD_WORDS.undecided, ''),
      cell(info.rival, SPREAD_WORDS.followRival, 'is-rival'),
    );
    card.append(three);
    return card;
  }
  if (info.kind === 'none') {
    card.append(element('h3', 'sp-card-title', SPREAD_WORDS.noReligion));
    card.append(sub(`${info.founded} of ${info.cap} founded in the world`));
    card.append(element('p', info.wanting ? 'sp-say is-wanting' : 'sp-say', info.say));
    return card;
  }
  const town = info.town;
  card.append(element('h3', 'sp-card-title', town.name));
  const facts = [town.owner, citizensWords(town.population)];
  if (town.holyOf !== null) {
    const holy = world.table.find((row) => row.religion === town.holyOf);
    if (holy !== undefined) facts.push(`holy city of ${holy.name}`);
  }
  card.append(sub(facts.join(' · ')));
  if (town.population > 0) {
    const bar = element('div', 'sp-bar');
    bar.setAttribute('aria-hidden', 'true');
    let used = 0;
    for (const one of town.followers) {
      const part = element('i');
      part.style.setProperty('--w', String(one.count));
      part.style.setProperty('--c', info.pressure.find((row) => row.religion === one.religion)?.ink ?? world.table.find((row) => row.religion === one.religion)?.ink ?? '#8d8791');
      bar.append(part);
      used += one.count;
    }
    const rest = element('i', 'is-rest');
    rest.style.setProperty('--w', String(Math.max(0, town.population - used)));
    bar.append(rest);
    card.append(bar);
  }
  appendPressure(card, info.pressure);
  if (town.mine) {
    const called = info.news?.called;
    if (called !== undefined && called !== null && called.cityId === town.id) {
      const done = element('div', 'sp-needs');
      const unit = scene.rail.find((one) => one.type === called.type);
      if (unit !== undefined) done.append(medal(unit));
      done.append(element('span', 'sp-needs-words', info.news!.say));
      card.append(done);
    } else if (info.calls.length > 0) {
      card.append(element('p', 'sp-sub sp-call-head', SPREAD_WORDS.callHere));
      const chips = element('div', 'sp-chips');
      for (const call of info.calls) {
        const chip = element('button', 'sp-chip');
        chip.type = 'button';
        chip.dataset.key = `here:${call.type}`;
        chip.append(element('span', '', call.name));
        if (call.price !== null) chip.append(faithFigure(call.price));
        if (call.refusal !== null) {
          chip.setAttribute('aria-disabled', 'true');
          chip.title = call.refusal;
          chip.setAttribute('aria-label', `${call.name}. ${call.refusal}`);
        }
        chip.addEventListener('click', () => handlers.callHere(town.id, call.type));
        chips.append(chip);
      }
      card.append(chips);
      if (info.news !== null && info.news.called === null) card.append(sub(info.news.say, 'is-wanting'));
    }
  }
  return card;
}

function drawWorldTable(world: SpreadWorld, view: SpreadView, handlers: SpreadSideHandlers): HTMLElement {
  const block = element('section', 'sp-world-table');
  const head = element('h3', 'sp-head', SPREAD_WORDS.worldTitle);
  head.append(element('small', 'sp-head-note', `${world.founded} of ${world.cap}`));
  block.append(head);
  if (world.founded === 0) {
    block.append(sub(SPREAD_WORDS.noneFounded));
    return block;
  }
  const table = element('div', 'sp-table');
  table.setAttribute('role', 'table');
  const headRow = element('div', 'sp-tr is-head');
  headRow.setAttribute('role', 'row');
  for (const [text, cls] of [
    ['Religion', ''],
    ['Holy city', ''],
    ['Towns', 'is-n'],
    ['On you', 'is-n'],
  ] as const) {
    const cell = element('span', cls === '' ? 'sp-th' : `sp-th ${cls}`, text);
    cell.setAttribute('role', 'columnheader');
    headRow.append(cell);
  }
  table.append(headRow);
  for (const row of world.table) {
    const line = element('button', view.religion === row.religion ? 'sp-tr is-on' : 'sp-tr');
    line.type = 'button';
    line.dataset.key = `religion:${row.religion}`;
    line.setAttribute('aria-pressed', String(view.religion === row.religion));
    line.setAttribute('aria-label', `${row.name}: holy city ${row.holyCity}, ${row.towns} towns${row.onYou > 0 ? `, ${signedPressure(row.onYou)} on your towns` : ''}. Show only its lines.`);
    const name = element('span', 'sp-td');
    const dot = element('i', 'sp-dot-ink');
    dot.style.setProperty('--c', row.ink);
    name.append(dot, element('span', '', row.name));
    line.append(name, element('span', 'sp-td', row.holyCity), element('span', 'sp-td is-n', String(row.towns)));
    line.append(element('span', 'sp-td is-n', row.onYou > 0 ? signedPressure(row.onYou) : ''));
    line.addEventListener('click', () => handlers.filter(row.religion));
    table.append(line);
  }
  block.append(table);
  if (world.unmet > 0) {
    block.append(sub(`${world.unmet} more you have not met`, 'sp-unmet'));
  }
  return block;
}

/** The seat's own missions: the town, and what each pays or when it opens. Nothing when it has none. */
function drawMissions(world: SpreadWorld): HTMLElement[] {
  const ours = world.missions.filter((mission) => mission.ours);
  if (ours.length === 0) return [];
  const block = element('section', 'sp-missions');
  const head = element('h3', 'sp-head', SPREAD_WORDS.missionsTitle);
  head.append(element('small', 'sp-head-note', String(ours.length)));
  block.append(head);
  const rows = element('ul', 'sp-rows');
  for (const mission of ours) {
    const row = element('li', 'sp-row');
    row.append(element('span', '', world.towns.find((town) => town.id === mission.town)?.name ?? ''));
    row.append(yieldElement('span', 'sp-row-figure', mission.says));
    rows.append(row);
  }
  block.append(rows);
  return [block];
}

/** The side of the tab: the rail, the card, the seat's missions, and the world's religions. */
export function drawSpreadSide(world: SpreadWorld, scene: SpreadScene, view: SpreadView, handlers: SpreadSideHandlers): HTMLElement {
  const side = element('aside', 'sp-side');
  side.append(drawRail(scene, handlers), drawCard(world, scene, handlers), ...drawMissions(world), drawWorldTable(world, view, handlers));
  return side;
}

/** The head's bank figure for the Spread tab: how many religious units are in the field. */
export function inFieldElement(count: number): HTMLElement {
  const slot = element('span', 'rt-bank-price');
  slot.append(element('span', 'rt-bank-label', 'in the field'), element('b', 'sp-field-count', String(count)));
  return slot;
}

/** The item a rail type is bought as. */
export function unitItem(type: UnitTypeId): PurchasableItem {
  return { kind: 'unit', id: type };
}

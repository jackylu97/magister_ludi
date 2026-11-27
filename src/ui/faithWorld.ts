/**
 * Readings the Faith sheet's Spread and Bonuses tabs share: the colour each
 * empire and each religion is drawn in on the dark ground, which religions a
 * seat has met, and how the world's religions stand by towns.
 *
 * - **Colours.** An empire's colour is its banner colour, made readable on the
 *   dark ground by the Caravans chart's own rule for the seat's own land
 *   (`planeColour` with `mine` set): the banner's hue, held light enough to
 *   read. A religion is drawn in its founder's colour (the ruling of
 *   2026-11-26, "Faith sheet, final design").
 * - **Met.** A religion the seat has met may be named. One the seat has not
 *   met is still counted where the design counts the whole world ("Where it
 *   stands" on Bonuses), but it is never named.
 */

import { seatInks } from '../art/seatInks';
import { hasMetSeat } from '../sim/diplomacy';
import { type GameState, type Religion, cityReligion, followerCount, playerById } from '../sim/state';
import { townKnownTo } from '../sim/visibility';
import { planeColour } from './caravanChart';

/** The grey a religion the seat has not met is drawn in. */
export const UNMET_INK = '#8d8791';

/**
 * An empire's banner colour, readable on the dark ground: the Caravans chart's
 * colour for the seat's own land, so the two screens say one colour for one
 * empire.
 */
export function readableInk(state: GameState, playerId: number): string {
  const inks = seatInks(playerById(state, playerId));
  return planeColour(inks.primary || '#56505a', true, inks.secondary);
}

/** A religion's colour: its founder's banner colour, readable on the dark ground. */
export function religionInk(state: GameState, religion: Religion): string {
  return readableInk(state, religion.founderId);
}

/**
 * Whether a seat has met a religion, so the sheet may name it: its own, or one
 * founded by an empire the seat has met, or one that a town the seat knows of
 * holds followers of. A known town is one on explored ground, in sight or not
 * (`townKnownTo`, the user's ruling of 2026-11-27); its followers are facts the
 * Spread chart and the faith lens already print.
 */
export function religionMet(state: GameState, seat: number, religion: Religion): boolean {
  if (religion.founderId === seat) return true;
  if (hasMetSeat(state, seat, religion.founderId)) return true;
  for (const city of state.cities) {
    if (followerCount(city, religion.id) <= 0) continue;
    if (townKnownTo(state, seat, city)) return true;
  }
  return false;
}

/** One religion's standing in the world, by the towns that follow it by majority. */
export interface ReligionStanding {
  religionId: number;
  /** Towns in the whole world where more than half the citizens follow it. */
  towns: number;
  /** Its name, or `null` for a religion the seat has not met. */
  name: string | null;
  /** Its colour, or the grey for a religion the seat has not met. */
  ink: string;
  ours: boolean;
}

/**
 * Every religion's standing over the whole world, most towns first (founding
 * order breaks a tie). Unmet religions are counted and left unnamed, as the
 * design asks of "Where it stands".
 */
export function religionStandings(state: GameState, seat: number): ReligionStanding[] {
  const counts = new Array<number>(state.religions.length).fill(0);
  for (const city of state.cities) {
    const held = cityReligion(city);
    if (held !== null) counts[held] = (counts[held] ?? 0) + 1;
  }
  return state.religions
    .map((religion) => {
      const met = religionMet(state, seat, religion);
      return {
        religionId: religion.id,
        towns: counts[religion.id] ?? 0,
        name: met ? religion.name : null,
        ink: met ? religionInk(state, religion) : UNMET_INK,
        ours: religion.founderId === seat,
      };
    })
    .sort((a, b) => b.towns - a.towns || a.religionId - b.religionId);
}

/** "1st", "2nd", "3rd", "4th", "11th". */
export function placeWord(place: number): string {
  const tens = place % 100;
  if (tens >= 11 && tens <= 13) return `${place}th`;
  const last = place % 10;
  return `${place}${last === 1 ? 'st' : last === 2 ? 'nd' : last === 3 ? 'rd' : 'th'}`;
}

/**
 * A religion's place among the standings: one more than the number of
 * religions with strictly more towns, so a tie shares a place.
 */
export function standingPlace(standings: readonly ReligionStanding[], religionId: number): number {
  const mine = standings.find((one) => one.religionId === religionId);
  if (mine === undefined) return standings.length;
  return 1 + standings.filter((one) => one.towns > mine.towns).length;
}

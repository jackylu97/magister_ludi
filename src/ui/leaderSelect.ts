/**
 * **The leaders as the new game reads them**: what each leader is, which leader
 * each rival seat gets, and the words and the portrait window the leader step
 * uses.
 *
 * This module is the pure half. It has no screen of its own since the new game
 * screens were rebuilt (`docs/flags.md`, "New game and the leader sheet: the
 * second pass is approved", 2026-12-02):
 * - the leader step is drawn by `leaderStep.ts`;
 * - the parts the leader step and the leader plate in play share are in
 *   `leaderCards.ts`;
 * - the Compendium reads `leaderOpeningWords` and `LEADER_STEP_WORDS.rules`
 *   from here, so this module must not import `leaderCards.ts` or
 *   `compendium.ts` (that would make an import cycle).
 *
 * **The table is walked, never listed** (CLAUDE.md's rule for the arena's
 * panel): every face comes out of `LEADER_IDS` and `describeCard`, so a new
 * leader in `data/leaders.json` appears on every screen with no edit here.
 * Nothing in this module names a leader.
 *
 * **No number is written in prose.** The clauses are `describeCard`'s, the
 * describer the Compendium's leader shelf uses, and they carry their
 * `[[kind:id|Name]]` refs for `setDescriptorText` to draw.
 */

import {
  type LeaderAbilityId,
  type LeaderId,
  LEADER_IDS,
  leaderDecks,
  leaderDef,
} from '../sim/leaderData';
import type { DeckId } from '../sim/statecraftData';
import { type CardClause, describeCard, ref } from '../sim/statecraft';
import { deckWord } from './deckBadges';
import type { PlayerSpec } from '../sim/state';
import { type BuildingId, buildingDef } from '../sim/buildingData';
import { type ImprovementId, improvementDef } from '../sim/improvementData';
import { type UnitTypeId, unitDef } from '../sim/unitData';
import { gatingTech } from '../sim/tech';
import { techAgeBands, techDef } from '../sim/techData';
import { type SeatInks, seatInks } from '../art/seatInks';
import { heraldryFor, heraldryMarkDataUri } from '../art/heraldryMarks';
import { hash3 } from '../render3d/hash';
import { element } from './dom';
import { eraWord } from './figures';
import { leaderPortraitUrl } from './leaderPortraits';

/**
 * What the Seats picker means when nobody is chosen.
 *
 * The **empty string**, so the picker's own "no value" and this one are the same
 * value: a leaderless game writes no key onto any spec and its config is
 * byte-identical to one from before leaders existed (`PlayerSpec.leader`).
 */
export const NO_LEADER = '';

/**
 * What the player's own seat is called when it sits under no figure, in a game
 * with one person in it (2026-11-18). Plain words and no colour: it reads as a
 * label beside a rod ("Your realm"), at the head of a sentence the rules write
 * ("Your realm has no draft waiting"), and as a possessive ("Your realm's").
 */
export const OWN_SEAT_NAME = 'Your realm';

/**
 * Which of a figure's two rows a line is about.
 *
 * The two kinds `isUnlocked` asks, and a third the tree has no queue for: a
 * **work of the ground** (batch L8, `docs/flags.md` (bbbbb)). A figure's second
 * unique may be a hall or a field, and everything a screen does with it — the
 * eyebrow, the keyword ref, the opening words, the gate — is the same question
 * asked one table over.
 */
export type LeaderRowKind = 'unit' | 'building' | 'improvement';

/** The eyebrow over a unique's line, one word per kind. */
export const LEADER_ROW_WORD: Record<LeaderRowKind, string> = {
  unit: 'Unique unit',
  building: 'Unique building',
  improvement: 'Unique improvement',
};

/** **How many lines a face prints.** Two abilities, one soldier, one building. */
export const LEADER_FACE_LINES = 4;

/**
 * **What opens a row nobody else may raise**, in the words a face prints.
 *
 * Two clauses, and they are `isUnlocked`'s own two (`tech.ts`, the
 * `unlockedByLeader` arm) said out loud: a row the tree names is opened by *that
 * technology*, and a row the tree names nothing of is opened by the empire
 * reaching the row's **own column** — which is the same field that prices it
 * (`docs/production-costs.md`, "a column IS a price"). The column is printed as
 * the age that owns it, because an age is what a player has a name for and a
 * column is an axis on the star chart.
 *
 * The technology arrives as a keyword ref, so the face and the sheet both put a
 * reader one press from the node that opens their soldier.
 */
export function leaderOpeningWords(kind: LeaderRowKind, id: string): string {
  // **A work of the ground is dated by its own row and nothing else.** An
  // improvement is not a queue item — there is no `gatingTech` for it and no
  // column on it either — so the one field that opens it is the one field that
  // gates it: `ImprovementDef.requiresTech`, the same gate a worker's sheet
  // greys with. A row no technology named would open from the first turn, which
  // is the honest reading and the sentence says so.
  if (kind === 'improvement') {
    const gate = improvementDef(id as ImprovementId).requiresTech;
    return gate === undefined
      ? 'from your first turn'
      : `with ${ref('tech', gate, techDef(gate).name)}`;
  }
  const gate = gatingTech(kind, id);
  if (gate !== null) return `with ${ref('tech', gate, techDef(gate).name)}`;
  const column =
    kind === 'unit'
      ? (unitDef(id as UnitTypeId).column ?? 1)
      : (buildingDef(id as BuildingId).column ?? 1);
  return `with ${eraWord(ageOfColumn(column))}`;
}

/**
 * Which age owns a column of the chart — `techAgeBands` read the way
 * `leaderData.ts`'s own `ageOfColumn` reads it, and for its reason: the ages own
 * disjoint runs of columns by construction, and a column past the last run
 * belongs to the last age there is.
 */
function ageOfColumn(column: number): number {
  const bands = techAgeBands();
  for (const band of bands) if (column >= band.from && column <= band.to) return band.age;
  return bands[bands.length - 1]?.age ?? 1;
}

/** One of a figure's two rows, as a screen prints it. */
export interface LeaderUniqueFace {
  kind: LeaderRowKind;
  id: string;
  /** The row's own name, as the roster prints it. */
  name: string;
  /** "with Steel" · "with Æra IV" — `leaderOpeningWords`. */
  opens: string;
  /** The whole line, the row's keyword ref and its opening: drawn, never raw. */
  text: string;
}

/** One of a figure's two abilities, worded. */
export interface LeaderAbilityFace {
  id: LeaderAbilityId;
  name: string;
  /** `describeCard`'s clauses — the deferred halves struck through. */
  clauses: CardClause[];
}

/** One figure, as the leader step and the leader plate print it. */
export interface LeaderFace {
  id: LeaderId;
  name: string;
  /** The leader's civilisation, the row's `people`: printed small under the name. */
  people: string;
  /** The two inks this figure's seat will wear — field, then device. */
  colors: SeatInks;
  /** The pair said in words, for a roster that prints them (the book's shelf). */
  colorWords: [string, string];
  /**
   * **The decks this figure's seat draws from**, worded — the row's two, or
   * all six for the rainbow (`leaderDecks`; the decks rework, D1a). The face's
   * identity line since the rework: what a figure *is* in the card game is
   * the pair of decks it holds, which is the "family and spectrum" the mockup
   * asked for and the sheet finally carries.
   */
  decks: string[];
  /** The same decks by id, for the stacks of cards that show them (`leaderCards.ts`). */
  deckIds: DeckId[];
  /** True for the figure who holds all six. */
  rainbow: boolean;
  /** Both lines held from the first turn, in the sheet's order. */
  abilities: [LeaderAbilityFace, LeaderAbilityFace];
  /**
   * **The two rows nobody else may raise**, in the sheet's order: the soldier,
   * then the hall or the ground.
   *
   * A pair rather than a field per kind (batch L8), because every screen does
   * the same thing with both and *which kind the second one is* is the figure's
   * business: a face prints two lines here, the Your Civ sheet prints two rows,
   * and neither has to know that one figure keeps his in the fields.
   */
  uniques: [LeaderUniqueFace, LeaderUniqueFace];
}

/** One printed line of a face: an ability, or one of the two rows. */
interface LeaderFaceLine {
  kind: 'ability' | LeaderRowKind;
  /** The eyebrow: the ability's name, or the kind of row. */
  label: string;
  /** What the line says. One clause for a row; an ability may say two. */
  clauses: CardClause[];
}

/** A figure's row, worded — the same shape for the soldier and the building. */
function uniqueFace(kind: LeaderRowKind, id: string, name: string): LeaderUniqueFace {
  const opens = leaderOpeningWords(kind, id);
  return { kind, id, name, opens, text: `${ref(kind, id, name)} · ${opens}` };
}

/**
 * **Every figure the sheet holds**, in sheet order — the picker's whole reading.
 *
 * An ability's words are `describeCard(ability.id)`: an ability is a card in
 * this vocabulary (`anyCardDef`'s thirteenth class), which is the whole argument
 * for writing one in the card vocabulary at all. A unique's words are its row's
 * name and the gate `isUnlocked` will ask about it — no describer, because a
 * unique is not an effect and saying it were one would claim the technology had
 * already come.
 */
export function leaderFaces(): LeaderFace[] {
  return LEADER_IDS.map((id) => {
    const def = leaderDef(id);
    return {
      id,
      name: def.name,
      people: def.people,
      // Through `seatInks` rather than off the row, so the picker and the board
      // read a figure's pair through the same one door (batch H7).
      colors: seatInks({ color: def.colors.primary, secondary: def.colors.secondary }),
      colorWords: [...def.colors.names] as [string, string],
      // Through `leaderDecks`, the one door the seat's own list is written
      // through at `newGame`, so the face promises exactly the pool the seat
      // gets.
      decks: leaderDecks(id).map(deckWord),
      deckIds: leaderDecks(id),
      rainbow: def.rainbow === true,
      abilities: def.abilities.map((ability) => ({
        id: ability.id,
        name: ability.name,
        clauses: describeCard(ability.id),
      })) as [LeaderAbilityFace, LeaderAbilityFace],
      uniques: [
        uniqueFace('unit', def.unit, unitDef(def.unit).name),
        // **Whichever kind the figure's second row is**, read off the sheet: a
        // hall for most of the roster, a work of the ground for the figure who
        // keeps his second unique in the fields. Nothing here names either.
        // The load validator has already refused a figure carrying neither, so
        // the fallback here is unreachable and says so by being the hall's.
        def.improvement !== undefined
          ? uniqueFace(
              'improvement',
              def.improvement,
              improvementDef(def.improvement).name,
            )
          : uniqueFace('building', def.building!, buildingDef(def.building!).name),
      ],
    };
  });
}

/**
 * **The four lines**, in the order a face prints them.
 *
 * The fold the roster is drawn from, so "a figure fits on the landing screen in
 * four lines" is a claim a suite with no document can hold to. The two abilities
 * first, because they are true from the first turn; the two rows after, because
 * they are promises with a date on them.
 */
export function leaderFaceLines(face: LeaderFace): LeaderFaceLine[] {
  return [
    ...face.abilities.map((ability) => ({
      kind: 'ability' as const,
      label: ability.name,
      clauses: ability.clauses,
    })),
    // Each row's eyebrow is its own kind's word, so the fourth line reads
    // "Unique improvement" for the figure whose second row is a field and
    // nothing on this screen decides which.
    ...face.uniques.map((row) => ({
      kind: row.kind,
      label: LEADER_ROW_WORD[row.kind],
      clauses: [{ text: row.text }],
    })),
  ];
}

/**
 * The stream index the cast is hashed on. Its own number, so that a second
 * seeded question asked on this screen one day cannot deal the same permutation.
 */
const CAST_STREAM = 0x1ea4;

/** The stream *Random* is dealt on — its own, for `CAST_STREAM`'s reason. */
const DEAL_STREAM = 0x0dea;

/**
 * **What Random deals** — a figure, by the seed, and the same seed deals the
 * same one (batch L7, `docs/flags.md` (yyyy)).
 *
 * The screen has no `Rng` and must not borrow the sim's (`rivalLeaders`' note
 * says why at length): this is the interface's own arithmetic over the number in
 * the seed field, so *Random* is a world's figure rather than a coin flip, a
 * player who rerolls the seed is dealt somebody else, and a player who types the
 * seed back gets the same figure a second time.
 *
 * It resolves **at the press**: the chosen value is the dealt figure's id from
 * that moment on, so the config carries a figure and never a marker, and the
 * detail card opens on whoever was dealt.
 */
export function dealtLeader(seed: number): LeaderId {
  const at = Math.abs(hash3(seed, 0, DEAL_STREAM)) % LEADER_IDS.length;
  return LEADER_IDS[at]!;
}

/**
 * **Which figure each rival sits under** — the deterministic rule, said once
 * (batch L4, `docs/flags.md` (nnnn)).
 *
 * **Every rival plays a figure**, and they are **distinct**: the rivals take the
 * sheet minus your own pick, ordered by a hash of the seed. A seed is therefore
 * a *cast* as well as a world — the same seed and the same seats deal the same
 * neighbours, which is the sentence the landing card already prints — and a
 * different seed may deal a different one. Nothing here is a draw: the landing
 * has no `Rng`, and a table dealt from the platform's own unseeded randomness
 * would be a table a save could not replay (hard rule 2; a leader rides into
 * `GameConfig`).
 *
 * The hash is `hash3`, the renderer's own integer scatter — a pure function of
 * `(seed, the figure's place on the sheet, a stream)`. **Never the sim's `Rng`,
 * and never its gameplay hash separator** (the one `src/sim/state.ts` says must
 * never be renamed): this is a question about the interface's own arithmetic,
 * and borrowing the gameplay stream would make a seeded outcome depend on a
 * screen. Ties fall back to sheet order, so the ordering is total and not merely
 * usually total.
 *
 * **Rivals take figures whether or not you do.** *No leader* is an answer about
 * your own seat — you play the plain rules — and it used to empty the whole
 * table, which made the world the one-click game drew a world with nobody in it.
 * Your own seat is still written byte-identically: no `leader` key at all.
 *
 * A table with more seats than the sheet has figures simply runs out, and the
 * seats past the end sit under none — the honest answer rather than a repeat.
 */
export function rivalLeaders(chosen: string, rivals: number, seed = 0): (LeaderId | undefined)[] {
  const rest = LEADER_IDS.map((id, at) => ({ id, at }))
    .filter((entry) => entry.id !== chosen)
    .sort((a, b) => {
      const byHash = hash3(seed, a.at, CAST_STREAM) - hash3(seed, b.at, CAST_STREAM);
      return byHash !== 0 ? byHash : a.at - b.at;
    });
  const seats: (LeaderId | undefined)[] = [];
  for (let at = 0; at < rivals; at += 1) seats.push(rest[at]?.id);
  return seats;
}

/**
 * The roster with its figures written on, **and the colours they bring**.
 *
 * A key is written only where there is one, exactly as `normalizeConfig` writes
 * a charge: a seat under no figure carries no `leader`, keeps the palette's ink
 * and names no `secondary`, and normalises byte for byte as a spec from before
 * leaders existed.
 *
 * A seat *under* a figure takes the figure's pair (batch H7, `docs/flags.md`
 * (oooo)): `colors.primary` onto `color` and `colors.secondary` onto
 * `secondary`, which is the whole of how a figure's colours reach a game. They
 * ride into `GameConfig` here and are read from there by every surface
 * (`seatInks`) — there is no second table anywhere mapping a seat to a pair, and
 * that is what makes a save fly the banners it was started with. It also takes
 * the figure's name onto `name` (2026-11-18), so no sentence names the seat by
 * its palette colour.
 *
 * A seat under no figure keeps its palette name, with one exception: **the
 * player's own seat in a game with one person in it is "Your realm"**
 * (`OWN_SEAT_NAME`, 2026-11-18). "No leader" is the landing's default, and the
 * user's own seat read "Crimson" on every surface. A hot-seat table keeps the
 * palette names, because there every seat is somebody's own.
 *
 * The `seed` is the landing's own — the number in the Seed field — so the cast
 * travels with the world rather than beside it.
 */
export function seatLeaders(
  players: readonly PlayerSpec[],
  chosen: string,
  seed = 0,
  useLeaderPersonas = false,
): PlayerSpec[] {
  const rivals = rivalLeaders(chosen, Math.max(0, players.length - 1), seed);
  const mine: LeaderId | undefined = chosen === NO_LEADER ? undefined : (chosen as LeaderId);
  const onePerson = players.filter((spec) => spec.isHuman === true).length === 1;
  return players.map((spec, seat) => {
    const leader = seat === 0 ? mine : rivals[seat - 1];
    if (leader === undefined) {
      return seat === 0 && onePerson && spec.isHuman === true ? { ...spec, name: OWN_SEAT_NAME } : { ...spec };
    }
    const def = leaderDef(leader);
    // **A seat under a figure is named by it** (2026-11-18, the user: "make
    // sure that the original 'Crimson' label is removed throughout the game and
    // it reads your leader instead"). `seatName` already prints the figure, but
    // a sentence the rules write ("… has 30 gold") reads `Player.name`, and that
    // was the palette's word. A name is data, not a rule: no outcome reads it.
    const seated = { ...spec, name: def.name, leader, color: def.colors.primary, secondary: def.colors.secondary };
    if (useLeaderPersonas && !spec.isHuman && def.persona) {
      if (def.persona === 'balanced') delete seated.persona;
      else seated.persona = def.persona;
    }
    return seated;
  });
}

// --- the leader step's words and window ---------------------------------------

/**
 * **The leader step's own words.** The head says "Choose your leader" (the
 * user: "this should really say choose your leader"). "No leader" is not a
 * choice any more (the user, 2026-12-02: "no leader goes"); `NO_LEADER` stays
 * for configs and tests. Plain, and no number in any of them.
 */
export const LEADER_STEP_WORDS = {
  title: 'Choose your leader',
  // The user, 2026-11-21: "we don't need 'from the first turn' ... Maybe just
  // write 'leader abilities' instead". The Compendium's leader page reads this
  // word.
  rules: 'Leader abilities',
  random: 'Random',
  /** Said beside the people of the leader that Random dealt. */
  randomLine: 'dealt by the seed',
} as const;

/** What fills the portrait window: a portrait, or the seat's charge on its ink. */
export type LeaderPicture = { kind: 'painted'; url: string } | { kind: 'charge' };

/**
 * **The one answer to "what is in the window"**, as `wonderPicture` is for a
 * wonder: the leader's portrait when the list in `leaderPortraits.ts` names
 * one, and the seat's charge on its ink otherwise (no portrait exists yet).
 */
export function leaderPicture(id: string): LeaderPicture {
  const url = leaderPortraitUrl(id);
  return url === null ? { kind: 'charge' } : { kind: 'painted', url };
}

// --- the card ---------------------------------------------------------------

/**
 * **The portrait window** (3:4): the leader's portrait when one exists
 * (`leaderPicture`), and until then the seat's charge on its ink, large, in
 * the same window. A table under no figure shows the seat's own canton.
 * The setup step and the flair gallery both draw it through this function.
 */
export function leaderPortraitNode(
  face: LeaderFace | null,
  seat: { color: string; secondary?: string; charge?: string },
): HTMLElement {
  const window = element('div', 'leader-portrait');
  const picture = face === null ? ({ kind: 'charge' } as const) : leaderPicture(face.id);
  if (picture.kind === 'painted') {
    window.dataset.picture = 'painted';
    window.style.backgroundImage = `url("${picture.url}")`;
    return window;
  }
  window.dataset.picture = 'charge';
  const inks = face === null
    ? seatInks({ color: seat.color, ...(seat.secondary === undefined ? {} : { secondary: seat.secondary }) })
    : face.colors;
  // The seat's ink as the ground, and the charge on a parchment plate in the
  // middle of it, as the board's fallback draws it.
  window.style.setProperty('--portrait-field', inks.primary);
  const plate = element('span', 'leader-portrait-plate');
  plate.setAttribute('aria-hidden', 'true');
  const mark = element('span', 'leader-portrait-mark');
  const uri = heraldryMarkDataUri(heraldryFor(0, seat.charge, face?.id), inks.secondary);
  mark.style.setProperty('--canton-mark', `url("${uri}")`);
  plate.append(mark);
  window.append(plate);
  return window;
}

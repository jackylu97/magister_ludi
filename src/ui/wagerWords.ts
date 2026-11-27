/**
 * **The wager words**: the player's reply to Hermes for each wager and
 * milestone, Hermes's own lines, and what counts toward each wager.
 *
 * The offer page (`wagerOffer.ts`) and the Abacus page (`abacusScreen.ts`)
 * print these. The user approved the design on 2026-11-27 (`docs/flags.md`,
 * "Victory page and wagers: approved for the build"). The design page is
 * `~/code/webciv-review/victory-mock/victory-final.html`, section "The lines".
 * The user asked for the reply (2026-11-27): "when you select a milestone, it
 * populates text for you to 'respond' to Hermes".
 *
 * No "Flavour" label on these pages
 * ---------------------------------
 * Hard rule 7 puts flavour in labelled places only. The wager pages are an
 * exception, by the user's ruling of 2026-11-27 on the Census ("'Flavour' isn't
 * needed, just write the flavour without marking it"), which the approved
 * design carries to these two pages. So Hermes's lines and the reply print with
 * no label. The rule's other halves still hold: plain words, no identifiers,
 * and no numbers in a sentence. A figure stands beside a line, never in it.
 *
 * One row for every wager the simulation has
 * ------------------------------------------
 * The tables are keyed by `WagerMetric`, the thirteen wagers in
 * `data/wagerMilestones.json`, so a fourteenth wager is a type error here until
 * it has its lines. `test/ui/wagerWords.test.ts` checks every row and every
 * strength.
 *
 * A line is chosen from facts the game holds and from nothing else (the age,
 * the seat and the milestone), so a reload of the same game prints the same
 * words. Nothing here draws from the game's dice.
 */

import type { WagerMark, WagerMetric } from '../sim/wagerMilestoneData';

/** The player's reply, for one bead, two beads and three beads. */
type ReplyLines = readonly [string, string, string];

/** What the player says to Hermes on choosing a milestone, by wager and strength. */
export const WAGER_REPLY_WORDS: Readonly<Record<WagerMetric, ReplyLines>> = {
  score: [
    'My realm will hold its own, Magister.',
    'I wager on the whole of my empire. It is sound.',
    'Lay them all down. No realm will stand as high as mine.',
  ],
  sixYields: [
    'My lands will give a little more.',
    'I wager on my fields and my forges together.',
    'Lay them all down. Everything I own will bear fruit.',
  ],
  scienceCulture: [
    'My scholars will not be idle.',
    'I wager on my schools and my poets.',
    'Lay them all down. This age will be known for my learning.',
  ],
  faithGold: [
    'My temples and my markets will earn their keep.',
    'I wager on my altars and my coin.',
    'Lay them all down. Gold and prayer will pour in.',
  ],
  purchases: [
    'I will spend with care, but I will spend.',
    'I wager on my purse. I mean to open it.',
    'Lay them all down. I will buy this age outright.',
  ],
  population: [
    'My towns will grow a little.',
    'I wager on my people. They are many, and will be more.',
    'Lay them all down. My streets will overflow.',
  ],
  cityProduction: [
    'One forge of mine will burn brighter.',
    'I wager on my best town. Its hammers do not rest.',
    'Lay them all down. No city on earth will out-build mine.',
  ],
  buildings: [
    'I will raise a few good walls.',
    'I wager on my builders. They have work ahead.',
    'Lay them all down. I will leave no ground unbuilt.',
  ],
  improvements: [
    'My farmers will break new ground.',
    'I wager on my land. Every field will be worked.',
    'Lay them all down. No hex of mine will lie idle.',
  ],
  luxuries: [
    'My table will gain a new taste.',
    'I wager on fine things. My merchants bring them from far.',
    'Lay them all down. Every fine thing in the world will be mine.',
  ],
  routeYields: [
    'My caravans will pay their way, Magister.',
    'I wager on my roads. My trade is strong.',
    'Lay them all down. No one alive trades as I will.',
  ],
  peopleYields: [
    'My great ones will leave their mark.',
    'I wager on my great people. Their works will pay.',
    'Lay them all down. Their names will feed my empire.',
  ],
  armyStrength: [
    'My soldiers will hold the line.',
    'I wager on my army. It is strong and growing.',
    'Lay them all down. No host will match mine.',
  ],
};

/** Hermes's lines, by the moment. One line of a row is chosen (`hermesLine`). */
export const HERMES_WORDS = {
  /** The offer, before the seat has claimed. */
  offer: ['Three wagers lie between us. Which will you claim?', 'A new age. Choose your wager.'],
  /** His answer to a claim for one bead. */
  afterOne: ['A careful claim. I accept it.', 'Modest, and wise. So be it.', 'A short road. Walk it.'],
  /** His answer to a claim for two beads. */
  afterTwo: ['A fair claim. I accept it.', 'Well judged. Let us see.', 'Neither timid nor rash. So be it.'],
  /** His answer to a claim for three beads. */
  afterThree: [
    'Bold. Few reach that mark.',
    'You ask much of yourself. I accept.',
    'The far mark. I will watch with interest.',
    'Then do not falter.',
  ],
  /** The seat reached its milestone. */
  kept: ['You made the mark. Take what is yours.', 'It is done as you said. The beads are yours.'],
  /** The age closed and the milestone was not reached. */
  lost: ['The age has closed and the mark stands unreached. I take back my beads.', 'Not this age. You owe me nothing.'],
  /** The first age, which asks no wager. */
  ageOne: ['The first age asks no wager. Pass a gold mark and take the bead on it.'],
} as const;

export type HermesMoment = keyof typeof HERMES_WORDS;

/** His answer to a claim, by the milestone's strength. */
const ANSWER_OF_MARK: Readonly<Record<WagerMark, HermesMoment>> = { 0: 'afterOne', 1: 'afterTwo', 2: 'afterThree' };

/** The moment of his answer to a claim of this milestone. */
export function hermesAnswerMoment(mark: WagerMark): HermesMoment {
  return ANSWER_OF_MARK[mark];
}

/**
 * One of Hermes's lines for a moment, chosen by the age and the seat, so every
 * seat may hear a different line and a reload hears the same one.
 */
export function hermesLine(moment: HermesMoment, age: number, seat: number): string {
  const row: readonly string[] = HERMES_WORDS[moment];
  const at = Math.abs(Math.round(age) * 3 + Math.round(seat)) % row.length;
  return row[at]!;
}

/** The player's reply to a claim of this wager and milestone. */
export function wagerReply(metric: WagerMetric, mark: WagerMark): string {
  return WAGER_REPLY_WORDS[metric][mark];
}

/**
 * What counts toward each wager, in a first-time player's words. Each line says
 * what the simulation's reading of the wager adds up (`wagerMetricNow`,
 * `src/sim/wagerMilestones.ts`).
 */
export const WAGER_COUNTS_WORDS: Readonly<Record<WagerMetric, string>> = {
  score:
    'Your towns and citizens, technologies, wonders, great people, conquests and army, and what the cards in play have paid you over the game.',
  sixYields: 'The food, production, gold, science, culture and faith that your empire makes each turn, added together.',
  scienceCulture: 'All the science and culture that your empire gains.',
  faithGold: 'All the faith and gold that your empire gains, before any spending.',
  purchases: 'The gold and faith that you spend on purchases. A sale or a refund takes away from it.',
  population: 'The citizens in all your towns.',
  cityProduction: 'The production each turn of your one best town.',
  buildings: 'Buildings and wonders that your towns finish or buy. A free or captured building does not count.',
  improvements: 'The hexes that you own with a working improvement. A pillaged hex does not count until it is repaired.',
  luxuries: 'The different luxuries that your empire has.',
  routeYields:
    'The yields that your trade routes pay your empire each turn, all kinds added together. Routes to your own towns and to foreign towns both count.',
  peopleYields: 'The yields each turn from the works and legacies of your great people.',
  armyStrength:
    'The combat strength of every military unit that you have, on land and at sea. Each unit adds its rank and any card bonus that always applies. Terrain, fortification and a general do not count.',
};

/**
 * When a wager is read: every turn, off the board as it stands, or as a count
 * from the first turn of the age (`wagerMetricIsCounted`).
 */
export const WAGER_WHEN_WORDS = {
  now: 'It is read every turn. On the first turn that it stands at your milestone you win the beads, even if it falls later.',
  counted: 'It counts from the first turn of this age. You win on the turn that the count reaches your milestone.',
} as const;

/** The words on the two pages that are not lines of the two speakers. */
export const WAGER_PAGE_WORDS = {
  offerTitle: 'The Wager',
  abacusTitle: 'The Abacus',
  speaker: 'Hermes Trismegistus',
  /** The reply's place before a milestone is chosen. */
  replyEmpty: 'Press a milestone to answer him.',
  confirm: 'Confirm',
  toAbacus: 'To the Abacus',
  /** The Abacus page's door back to the offer, while the seat has not claimed. */
  choose: 'Choose your wager',
  youHave: 'you have',
  /** The parts of the figure, at the foot of the hover card. */
  total: 'You have',
  /** A closed panel on the offer page, once another wager was claimed. */
  closed: 'Closed. He took the beads back.',
  /** The lost panel's line, before Hermes's own. */
  ageClosed: 'The age closed.',
  /** The kept panel's line, before Hermes's own. `{turn}` is the turn. */
  reached: 'Reached on turn {turn}.',
  /** The track's start when it does not start at zero. */
  floor: 'from',
  /** The hover text of a milestone. */
  risk: 'You lose nothing that you hold. If you claim this milestone and reach only a nearer one, you win no beads this age. The claim is final when you press Confirm.',
  /** The Great Work band, before the fifth age. */
  workWaiting: 'The Great Work opens in the fifth age.',
  workOpen: 'The Great Work',
} as const;

/** "You have passed two of three." The first age's line, in words. */
export function ageOnePassedLine(passed: number): string {
  const words = ['none', 'one', 'two', 'three'];
  if (passed <= 0) return 'Pass a gold mark to take the bead on it.';
  if (passed >= 3) return 'You have passed all three.';
  return `You have passed ${words[passed]} of three.`;
}

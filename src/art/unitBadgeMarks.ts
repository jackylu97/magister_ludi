import { dot, type MarkPath } from './resourceMarks';

/** Original silhouettes for units that shared a badge. Draw at 24 units so the
 * marks keep the same margins as the line drawings in public/sprites/icons. */
export const UNIT_BADGE_BOX = 24;
const cut = (d: string): { paths: MarkPath[] } => ({
  paths: [{ d, width: 0, fill: true, fillRule: 'evenodd' }],
});

export const UNIT_BADGE_MARKS = {
  // Standard units. The two arrows also distinguish Bowman from Archer in the queue.
  bowman: cut('M7 2L12 9H8.6V18L7 22L5.4 18V9H2ZM17 2L22 9H18.6V18L17 22L15.4 18V9H12Z'),
  fireLance: cut('M13 1C14 7 5 7 8 13Q5 12 5 8C-3 22 15 25 19 18Q23 12 18 7Q18 12 15 12Q19 6 13 1ZM12 12C12 15 8 16 9 19Q12 22 15 19Q16 16 12 12Z'),
  arquebusier: cut('M2 17L9 12L11 12L18 5L21 8L13 16L9 16L5 22ZM10 3L12 7L10 9L6 6ZM19 11L23 13L20 16L17 14Z'),
  basilisk: cut('M1 18L7 14L4 12L5 8L18 4L20 2L23 10L20 10L15 12A6 6 0 1 1 7 18L2 21Z'+dot(13,16,2.7)),
  // The winding key is visible above the clockwork knight's visor.
  leonardosKnight: cut('M5 5A4 4 0 0 1 12 2A4 4 0 1 1 14 9V11L19 13V15H10V18H19L16 22H6V13L10 11V9Q5 9 5 5Z'+dot(9,5,1.45)+dot(15,5,1.45)),
  inquisitor: cut('M.5 12Q12 -6 23.5 12Q12 30 .5 12ZM4.5 12Q12 1 19.5 12Q12 23 4.5 12Z'+dot(12,12,3.4)),

  // Troops raised by Orders.
  conscript: cut('M2 20V16Q3 12 7 12L12 17L17 12Q21 12 22 16V20Z'+dot(12,6.5,4.8)),
  knightsTemplar: cut('M6 2H18L15 9L22 6V18L15 15L18 22H6L9 15L2 18V6L9 9Z'),
  companyGuard: cut('M3 3H21V11Q21 18 12 23Q3 18 3 11ZM6 6V10L12 14L18 10V6L12 10Z'),
  numidianCavalry: cut('M5 17L14 4L19 2L18 7L8 20L3 21ZM1 8L9 7L6 11H1ZM2 13H5L3 16H2ZM13 18L21 8L22 13L16 21Z'),

  // Leader units. Each has one large, recognisable feature at a glance.
  hypaspist: cut('M2 6Q11 -3 22 5L19 11Q12 5 5 12ZM5 16Q12 4 19 15V21H13V16L9 17V22H5Z'),
  xiongnuHorseArcher: cut('M22 10L18 6L19 1L14 4L4 3L10 7L1 9L9 12L2 16L9 16L6 22H17L14 13L20 15Z'+dot(16,8.5,1.35)),
  gendarme: cut('M10 15C-1 10 0 5 6 7L9 10Q7 5 12 1Q17 5 15 10L18 7C24 5 25 10 14 15L18 15V18H14L12 23L10 18H6V15Z'),
  janissary: cut('M3 4L18 1L22 14L17 12L15 17H6L8 11ZM5 19H17V22H5Z'),
  qinCrossbowman: cut('M2 7L10 4L12 1L14 4L22 7V11L14 8V12L22 15V19L14 16V22H10V16L2 19V15L10 12V8L2 11Z'),
  slinger: cut('M2 7L5 5L10 14H14L19 5L22 7L16 18H8ZM10 20H14V23H10Z'+dot(12,6,3.7)),
  ballistaElephant: cut('M1 7L8 5L12 8L16 5L23 7L21 16L17 13L16 20L13 22V12H11V22L8 20L7 13L3 16ZM7 0H17V3H7Z'),
  eagleWarrior: cut('M2 20L7 12L2 13L8 5L4 4Q15 0 18 6Q24 6 22 14L17 11L13 16L14 22L8 18Z'+dot(13.7,7.7,1.5)),
  sparabara: cut('M2 9L5 3H10V18L6 22L2 18ZM14 3H19L22 9V18L18 22L14 18Z'),
  mandekalu: cut('M2 9Q4 4 9 4L12 1L15 4Q20 4 22 9ZM4 11H20L18 15H14V22H10V15H6Z'),
  alexandrianGalley: cut('M3 12Q6 8 5 3H16L20 12ZM1 13L7 16H17L23 12L20 19L12 22L4 19Z'),
  condottiere: cut('M3 20L11 12L4 15L5 10L13 7L7 7Q9 1 22 2Q23 12 16 15L16 10L13 17L8 18L5 22Z'),
  camelArcher: cut('M2 5L5 3V1L8 4V11Q12 2 16 10L21 11L23 17H20V22H17L16 17H10L9 22H6L5 15L4 8H1Z'),
  hwacha: cut('M1 5L6 2L9 11L6 12ZM10 1H14V11H10ZM18 2L23 5L18 12L15 11ZM4 14H20V18H4Z'+dot(8,21,2)+dot(16,21,2)),
  rihlaCaravan: cut('M12 0L15 6L22 3L19 10L24 12L18 15L21 21L14 18L12 24L9 18L3 21L6 14L0 12L6 9L3 3L10 6Z'+dot(12,12,3)),
};

export type UnitBadgeMark = keyof typeof UNIT_BADGE_MARKS;
export const UNIT_BADGE_IDS = Object.keys(UNIT_BADGE_MARKS) as UnitBadgeMark[];

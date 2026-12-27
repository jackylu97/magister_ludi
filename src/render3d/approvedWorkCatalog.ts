import type { GameMap } from '../sim/map';

export const APPROVED_WORKS = {
  townKeep: { file: 'town-keep', scale: 1, yaw: -.15, radius: .72, fallback: 'townKeep' },
  outpost: { file: 'outpost', scale: 1, yaw: .10, radius: .68, fallback: 'outpost' },
  physicGarden: { file: 'physic-garden', scale: 1, yaw: -.20, radius: .76, fallback: 'physicGarden' },
  qanat: { file: 'qanat', scale: 1, yaw: -.20, radius: .76, fallback: 'qanat' },
  millPond: { file: 'mill-pond', scale: 1, yaw: -.18, radius: .77, fallback: 'millPond' },
  waystation: { file: 'waystation', scale: 1, yaw: 0, radius: .81, fallback: 'waystation' },
  polder: { file: 'polder', scale: 1, yaw: .05, radius: .80, fallback: 'polder' },
  smelter: { file: 'smelter', scale: .93, yaw: -.12, radius: .64, fallback: 'manufactory' },
  stoneCircle: { file: 'stone-circle', scale: 1, yaw: .05, radius: .68, fallback: 'landmark' },
  cliffMonastery: { file: 'cliff-monastery', scale: .98, yaw: -.20, radius: .68, fallback: 'holySite' },
  nazcaLines: { file: 'nazca-lines', scale: .99, yaw: -.21, radius: .90, fallback: 'farm' },
  inuksuk: { file: 'inuksuk', scale: .90, yaw: .20, radius: .64, fallback: 'landmark' },
  totemPole: { file: 'totem-pole', scale: .93, yaw: .30, radius: .67, fallback: 'landmark' },
  stepwell: { file: 'stepwell', scale: .94, yaw: -.26, radius: .90, fallback: 'qanat' },
  hillfort: { file: 'hillfort', scale: .91, yaw: .13, radius: .90, fallback: 'townKeep' },
  baray: { file: 'baray', scale: .86, yaw: 0, radius: .90, fallback: 'polder' },
  fishTraps: { file: 'fish-traps', scale: 1, yaw: -.42, radius: .70, fallback: 'fishTraps' },
  wildOrchard: { file: 'wild-orchard', scale: 1, yaw: .18, radius: .84, fallback: 'wildOrchard' },
  paradiseGarden: { file: 'paradise-garden', scale: .92, yaw: -.27, radius: .90, fallback: 'paradiseGarden' },
} as const;
export type ApprovedWorkId = keyof typeof APPROVED_WORKS;
export const APPROVED_WORK_IDS = Object.keys(APPROVED_WORKS) as ApprovedWorkId[];
export function isApprovedWork(id?: string): id is ApprovedWorkId {
  return id !== undefined && Object.prototype.hasOwnProperty.call(APPROVED_WORKS, id);
}

// Common works keep their rules row. Only a resource visible to this seat
// can select a crop-specific sculpt.
export const WORK_MODELS = {
  ...APPROVED_WORKS,
  vineyard: { file: 'vineyard', scale: 1, yaw: -.12 },
  cottonField: { file: 'cotton', scale: 1, yaw: -.19 },
  camp: { file: 'camp', scale: .84, yaw: -.23 },
  mine: { file: 'mine', scale: .768, yaw: -.18 },
  quarry: { file: 'quarry', scale: 1.02, yaw: -.22 },
} as const;
export type WorkModelId = keyof typeof WORK_MODELS;

export function workModel(improvement: string | undefined, resource: string | null): WorkModelId | undefined {
  if (isApprovedWork(improvement) || improvement === 'mine' || improvement === 'quarry' || improvement === 'camp') return improvement;
  if (improvement === 'plantation') {
    if (resource === 'wine') return 'vineyard';
    if (resource === 'cotton') return 'cottonField';
  }
  return undefined;
}

/** A gallery can display a sculpt before its gameplay row exists. Saved maps contain only real improvements. */
export const workGalleryPreviews = new WeakMap<GameMap, ReadonlyMap<number, ApprovedWorkId>>();

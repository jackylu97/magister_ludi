/** Shared data and plain records for the endgame. This module does not run game rules. */
import data from '../../data/greatWork.json';
import type { CardDefBase, OnDraftGrant } from './statecraftData';
import type { TechId } from './techData';

export type WorkYield = 'production' | 'science' | 'culture';
export type WorkCurrency = 'gold' | 'faith';
export type WorkElement = 'earth' | 'water' | 'air' | 'metal' | 'fire' | 'wood';
export type WorkBoonId = keyof typeof data.boons;
export interface WorkBoon extends CardDefBase { element: WorkElement; grants: OnDraftGrant[] }
export const GREAT_WORK = data.rules as typeof data.rules & { openingTech: TechId };
export const WORK_BOONS = data.boons as unknown as Record<WorkBoonId, WorkBoon>;
export const WORK_BOON_IDS = Object.keys(WORK_BOONS) as WorkBoonId[];

export interface Projection {
  cityId: number;
  startedTurn: number;
  endsTurn: number;
}
export interface GreatWorkProgress {
  points: number;
  boons: { element: WorkElement; turn: number }[];
  projection?: Projection;
}
export type GreatWorkEvent =
  | { kind: 'stageComplete'; playerId: number; turn: number; stage: number; element: WorkElement }
  | { kind: 'projectionBegun'; playerId: number; turn: number; cityId: number; endsTurn: number }
  | { kind: 'projectionBroken'; playerId: number; turn: number; cityId: number; captorId: number | null };

export function isWorkYield(value: unknown): value is WorkYield {
  return value === 'production' || value === 'science' || value === 'culture';
}
export function isWorkBoonId(value: unknown): value is WorkBoonId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(WORK_BOONS, value);
}
export function boonForElement(value: unknown): WorkBoonId | undefined {
  return WORK_BOON_IDS.find(id => WORK_BOONS[id].element === value);
}

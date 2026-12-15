/** Shared by the board, garrisons, Faith and the Compendium. No WebGL imports. */
import look from '../../data/view3d.json';
import { UNIT_TYPE_IDS, unitDef, type UnitTypeId } from '../sim/unitData';
import {
  NAVAL_RIGS, NAVAL_CANTONS, NAVAL_HULLS, NAVAL_RIG_MARKS, NAVAL_CANTON_MARKS,
  NAVAL_MARK_STROKE, type NavalCanton, type NavalRig,
} from './navalMarks';
import { markSvg } from './resourceMarks';
import { UNIT_BADGE_BOX, UNIT_BADGE_MARKS, EXTRA_BADGE_IDS, type UnitBadgeMark } from './unitBadgeMarks';

export type NavalBadgeId = `naval${NavalRig}${Capitalize<NavalCanton>}`;

export function navalBadgeId(rig: NavalRig, canton: NavalCanton): NavalBadgeId {
  const suffix = (canton.charAt(0).toUpperCase() + canton.slice(1)) as Capitalize<NavalCanton>;
  return `naval${rig}${suffix}`;
}

export const NAVAL_CLASS_CANTON: Record<'navalLight' | 'navalHeavy' | 'navalRanged', NavalCanton> = {
  navalLight: 'chevrons',
  navalHeavy: 'rook',
  navalRanged: 'crosshair',
};

export const BADGE_MARK_PAIRS: ReadonlyMap<NavalBadgeId, { rig: NavalRig; canton: NavalCanton }> =
  new Map(
    NAVAL_RIGS.flatMap((rig) =>
      NAVAL_CANTONS.map(
        (canton) => [navalBadgeId(rig, canton), { rig, canton }] as const,
      ),
    ),
  );

export type BadgeClass = UnitBadgeMark | NavalBadgeId | keyof typeof NAVAL_CLASS_CANTON;

// Preserve the existing atlas order. Reserve the three unused hull combinations
// and one fallback per ship role for units without a rig.
export const BADGE_CELLS: readonly BadgeClass[] = [
  'settler', 'worker', 'melee', 'ranged', 'mounted', 'mountedRanged',
  'siege', 'scout', 'greatPerson', 'religious', 'spear', 'trader',
  'warrior', 'longswordsman', 'pikeman', 'compositeBowman', 'crossbowman',
  'chariot', 'knight', 'trebuchet', 'prophet', 'navalLight', 'navalHeavy', 'navalRanged',
  ...BADGE_MARK_PAIRS.keys(),
  'phalanx', 'legionary', 'spearWall', 'horseArcher', 'cataphract', 'warElephant',
  ...EXTRA_BADGE_IDS,
];

/**
 * A dedicated drawing takes priority over a shared role. An unillustrated row
 * still gets a meaningful mark, even if it shares another unit's model.
 */
export function badgeClassFor(type: UnitTypeId): BadgeClass {
  const def = unitDef(type);
  if (def.greatWork) return 'greatPerson';
  if (def.prophesies) return 'prophet';
  const badge = BADGE_OVERRIDES.get(type);
  if (badge) return badge;
  if (def.proclaims || def.purges) return 'religious';
  if (def.masts !== undefined && def.canton !== undefined) {
    return navalBadgeId(def.masts, def.canton);
  }
  return def.trades ? 'trader' : def.modelClass;
}

const BADGE_OVERRIDES: ReadonlyMap<UnitTypeId, BadgeClass> = (() => {
  const out = new Map<UnitTypeId, BadgeClass>();
  for (const [type, cls] of Object.entries(look.badges.byUnitType)) {
    if (!UNIT_TYPE_IDS.includes(type as UnitTypeId)) {
      throw new Error(`view3d.json: badges.byUnitType names an unknown unit type: ${type}`);
    }
    if (!BADGE_CELLS.includes(cls as BadgeClass)) {
      throw new Error(`view3d.json: badges.byUnitType.${type} is not a badge class: ${cls}`);
    }
    out.set(type as UnitTypeId, cls as BadgeClass);
  }
  return out;
})();

// Compose the same paths for SVG and for the two canvas atlases.
export function badgePaths(badge: BadgeClass) {
  const pair = BADGE_MARK_PAIRS.get(badge as NavalBadgeId);
  if (pair) return [...NAVAL_RIG_MARKS[pair.rig].paths, ...NAVAL_HULLS[pair.canton].paths];
  const fallback = NAVAL_CLASS_CANTON[badge as keyof typeof NAVAL_CLASS_CANTON];
  if (fallback) return NAVAL_CANTON_MARKS[fallback].paths;
  return UNIT_BADGE_MARKS[badge as UnitBadgeMark].paths;
}

const urls = new Map<BadgeClass, string>();

export function unitBadgeUri(badge: BadgeClass): string {
  const existing = urls.get(badge);
  if (existing) return existing;
  const svg = markSvg(badgePaths(badge), UNIT_BADGE_BOX, NAVAL_MARK_STROKE, '#2f2b32');
  const uri = 'data:image/svg+xml,' + encodeURIComponent(svg);
  urls.set(badge, uri);
  return uri;
}

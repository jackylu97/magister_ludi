/**
 * **What a technology does to the army that already stands**
 * (`docs/plans/bot-decision-forecasts.md`, step 2).
 *
 * A technology that opens a unit upgrades every older piece that may become one,
 * at once and for nothing. Before this file the bot priced such a technology only
 * by the one new soldier a town could then train.
 *
 * The list of upgrades is the simulation's own (`previewUpgrades`, `sim/tech.ts`),
 * so a scarce resource stops the sweep here at the piece where it stops in play.
 * The army is carried along a road: the second technology of a road finds the
 * pieces, and the free copies, that the first one left.
 *
 * What this does not read: whether a piece can walk to a fight. Every upgraded
 * soldier counts for its strength wherever it stands.
 */

import type { ValueContext } from './value';
import { type ValueTerm, foldTerms, nest } from './decision';
import { explainLump } from './gifts';
import { } from './prices';
import { resourceDef, resourcesOfKind } from '../sim/resourceData';
import type { GameState } from '../sim/state';
import { type UnitUpgrade, previewUpgrades } from '../sim/tech';
import { type TechId, techDef } from '../sim/techData';
import { type UnitTypeId, isCombatant, isExplorer, unitDef } from '../sim/unitData';

/** The army after the technologies of a road so far. */
export interface ArmyAfter {
  board: GameState;
  /** What the last technology of the road upgraded. */
  upgrades: UnitUpgrade[];
}

const ARMY_MEMO = new WeakMap<ValueContext, Map<string, ArmyAfter>>();
const CLIMB_MEMO = new WeakMap<ValueContext, ReadonlySet<UnitTypeId>>();

/** Every type above a type this seat fields, on the upgrade chains. */
function typesAhead(ctx: ValueContext): ReadonlySet<UnitTypeId> {
  const known = CLIMB_MEMO.get(ctx);
  if (known !== undefined) return known;
  const ahead = new Set<UnitTypeId>();
  for (const unit of ctx.state.units) {
    if (unit.ownerId !== ctx.playerId) continue;
    let next = unitDef(unit.type).upgradesTo;
    while (next !== undefined && !ahead.has(next)) {
      ahead.add(next);
      next = unitDef(next).upgradesTo;
    }
  }
  CLIMB_MEMO.set(ctx, ahead);
  return ahead;
}

/** Can this technology upgrade a piece of this seat? It opens a later type, or shows a resource one needs. */
export function touchesArmy(ctx: ValueContext, tech: TechId): boolean {
  const ahead = typesAhead(ctx);
  if (ahead.size === 0) return false;
  if ((techDef(tech).unlocks.units ?? []).some((unit) => ahead.has(unit))) return true;
  return resourcesOfKind('strategic').some((id) => resourceDef(id).requiresTech === tech);
}

/**
 * **The army once `tech` lands, after the technologies in `before`**, or `null`
 * when `tech` cannot upgrade a piece. `before` holds only technologies for which
 * `touchesArmy` is true, in the order they land. Kept for the sitting, so the
 * roads that share a beginning share the walk.
 */
export function armyAfter(ctx: ValueContext, before: readonly TechId[], tech: TechId): ArmyAfter | null {
  if (!touchesArmy(ctx, tech)) return null;
  let memo = ARMY_MEMO.get(ctx);
  if (memo === undefined) {
    memo = new Map();
    ARMY_MEMO.set(ctx, memo);
  }
  const key = [...before, tech].join('|');
  const held = memo.get(key);
  if (held !== undefined) return held;
  const last = before[before.length - 1];
  const from = last === undefined ? ctx.state : armyAfter(ctx, before.slice(0, -1), last)!.board;
  const after = previewUpgrades(from, ctx.playerId, [tech]);
  memo.set(key, after);
  return after;
}

/** A soldier's strength as the build list reads it: its better figure (`explainSoldier`). */
function strengthOf(type: UnitTypeId): number {
  const def = unitDef(type);
  return Math.max(def.combatStrength, def.rangedStrength ?? 0);
}

/**
 * **What the upgrades are worth**, or `null` when no soldier becomes stronger.
 *
 * Each upgraded soldier is worth the strength it gains, at the weight a new
 * soldier's strength has (`weights.military`). A change in its highest health
 * counts as strength, because a piece with a tenth more health fights a tenth
 * longer. While enemies stand near a town, each of them is met by one better
 * soldier, for the share of `threat.militaryBonus` that the piece did not bring
 * before. Any gold the upgrade costs is charged.
 */
export function upgradeTerm(ctx: ValueContext, after: ArmyAfter): ValueTerm | null {
  const groups = new Map<string, { from: UnitTypeId; to: UnitTypeId; count: number; gain: number; copies: number }>();
  let gold = 0;
  let soldiers = 0;
  let better = 0;
  for (const row of after.upgrades) {
    gold += row.gold;
    const def = unitDef(row.to);
    if (!isCombatant(def) || isExplorer(def)) continue;
    const was = strengthOf(row.from);
    const health = row.maxHealth.before > 0 ? row.maxHealth.after / row.maxHealth.before : 1;
    const now = strengthOf(row.to) * health;
    const key = `${row.from}|${row.to}`;
    const group = groups.get(key) ?? { from: row.from, to: row.to, count: 0, gain: 0, copies: 0 };
    group.count += 1;
    group.gain += now - was;
    if (row.takesCopy) group.copies += 1;
    groups.set(key, group);
    soldiers += 1;
    if (now > 0) better += Math.max(0, 1 - was / now);
  }
  if (soldiers === 0) return null;
  const parts: ValueTerm[] = [...groups.values()].map((group) => ({
    label:
      `${group.count} ${unitDef(group.from).name} → ${unitDef(group.to).name}, ` +
      `${strengthOf(group.from)} to ${strengthOf(group.to)} strength × ${ctx.ai.weights.military}` +
      (group.copies > 0 ? ` (${group.copies} take a copy of a strategic resource)` : ''),
    value: group.gain * ctx.ai.weights.military,
  }));
  const met = Math.min(ctx.threat, soldiers);
  if (met > 0 && better > 0) {
    parts.push({
      label: 'enemy pieces near a town, each met by a better soldier',
      value: met * (better / soldiers) * ctx.ai.threat.militaryBonus,
    });
  }
  if (gold > 0) parts.push(nest(`${gold} gold for the upgrades`, explainLump({ gold }, ctx), 'sub'));
  return {
    label: `${soldiers} soldier${soldiers === 1 ? '' : 's'} upgraded at once`,
    value: foldTerms(parts),
    parts,
  };
}

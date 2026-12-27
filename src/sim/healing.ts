/**
 * How much a unit heals at the end of this turn, as a labelled list.
 *
 * The one place a unit's heal is decided. The `healUnits` phase (`turn.ts`)
 * adds the fold of this list to the unit's health, and the unit sheet prints
 * the same fold as "+X HP" on the Fortify button (`src/ui/unitPanel.ts`). So the
 * figure a player reads and the health the turn gives cannot disagree (hard
 * rule 5: the total is the fold of the list).
 *
 * The rule, in order:
 *
 *   1. A unit heals only if it rested: it spent no movement and did not attack
 *      this turn (`isRested`, `units.ts`).
 *   2. A unit at full health heals nothing.
 *   3. Under the `noHealAbroad` law, a unit outside its owner's borders heals
 *      nothing. A hex nobody owns is outside the borders.
 *   4. A rested unit gains the base heal, the own-territory bonus, and the
 *      own-city bonus if that city is not under siege. Cards and nearby
 *      friendly buildings add their own lines.
 *   5. The sum is capped at the unit's maximum health (`unitMaxHp`), as a
 *      labelled line of its own, so the fold is the health the unit gains.
 *
 * `unitHealRefusal` explains why the resting lines do not apply. Healing rites
 * and a card's `always` heal (The Commissariat) can still heal a unit that moved,
 * attacked or stands abroad under `noHealAbroad`. Both keep the full-health cap.
 *
 * The siege reading uses the same field as city healing. Its memo expires on
 * every command and phase, because moving an enemy can change the siege.
 */

import { buildingAdjacentHeal } from './buildingEffects';
import { cityAt, tileOwnerPlayerId } from './cities';
import { siegeField, underSiege } from './combat';
import { getTileAt, tileHex, wrappedDistance } from './map';
import { unitHealthBonus } from './resourceEffects';
import { slateMemo } from './slate';
import { RULES } from './rulesData';
import { isRiteId, riteDef } from './religionData';
import type { GameState, Unit } from './state';
import { cardBehaviorRule, explainCardUnitStat } from './statecraft';
// What a town holds, a card's grants included (Expansionist batch E12).
import { townShelf } from './statecraft/evaluator';
import { unitMaxHp } from './unitData';
import { fullMovement } from './units';

/** One labelled share of a unit's heal this turn. */
export interface UnitHealLine {
  label: string;
  amount: number;
}

/**
 * Why this unit heals nothing at the end of this turn, in a player's words, or
 * `null` when it heals.
 *
 * Clauses 1 to 3 of the module's rule. The sentences name no number (hard rule
 * 7), so they read the same whatever the data says.
 */
export function unitHealRefusal(state: GameState, unit: Unit): string | null {
  if (unit.hasAttacked) return 'It attacked this turn.';
  if (unit.movesLeft !== fullMovement(unit, state)) return 'It moved or acted this turn.';
  const maxHp = unitMaxHp(unit, unitHealthBonus(state, unit.ownerId));
  if (unit.hp >= maxHp) return 'It is at full health.';
  if (
    cardBehaviorRule(state, unit.ownerId, 'noHealAbroad') &&
    tileOwnerPlayerId(state, unit.col, unit.row) !== unit.ownerId
  ) {
    return 'Under your laws, units do not heal outside your borders.';
  }
  return null;
}

/**
 * What this unit heals at the end of this turn. Resting and location lines
 * require an eligible rest; healing rites keep their separate eligibility.
 */
export function explainUnitHeal(state: GameState, unit: Unit): UnitHealLine[] {
  const maxHp = unitMaxHp(unit, unitHealthBonus(state, unit.ownerId));
  if (unit.hp >= maxHp) return [];
  const sources = slateMemo(state, 'economy', 'unitHealingRites', `${unit.ownerId}:${state.turn}`, () => {
    const found: { tile: ReturnType<typeof tileHex>; label: string; range: number; amount: number }[] = [];
    for (const city of state.cities) {
      if (city.ownerId !== unit.ownerId || !city.timed?.length) continue;
      const seen = new Set<string>();
      for (const entry of city.timed) {
        if (entry.expiresTurn <= state.turn || seen.has(entry.card) || !isRiteId(entry.card)) continue;
        const rite = riteDef(entry.card);
        if (!rite.healing) continue;
        seen.add(entry.card);
        found.push({ tile: tileHex(getTileAt(state.map, city.col, city.row)!), label: rite.name, ...rite.healing });
      }
    }
    return found;
  });
  const lines: UnitHealLine[] = [];
  if (unitHealRefusal(state, unit) === null) {
    lines.push({ label: 'Resting', amount: RULES.healing.perTurnIfRested });
    if (tileOwnerPlayerId(state, unit.col, unit.row) === unit.ownerId) {
      lines.push({ label: 'Own territory', amount: RULES.healing.ownTerritoryBonus });
      const city = cityAt(state, unit.col, unit.row);
      if (city?.ownerId === unit.ownerId) {
        const field = slateMemo(state, 'revision', 'unitHealingSiege', String(unit.ownerId), () =>
          siegeField(state, unit.ownerId));
        if (!underSiege(state, city, field)) {
          lines.push({ label: 'Own city', amount: RULES.healing.ownCityBonus });
        }
      }
    }
    lines.push(...explainCardUnitStat(state, unit, 'heal'), ...keepHealLines(state, unit));
  }
  // The heal a card gives at any time (The Commissariat's `always` rows). Read
  // outside the test above, so a unit that rested gets it once.
  lines.push(...explainCardUnitStat(state, unit, 'heal', undefined, true));
  if (sources.length) {
    const here = tileHex(getTileAt(state.map, unit.col, unit.row)!);
    for (const source of sources) {
      if (wrappedDistance(state.map, source.tile, here) <= source.range) lines.push({ label: source.label, amount: source.amount });
    }
  }
  // The cap, as a line, so the fold is the health the unit actually gains. The
  // piece's own maximum, with its empire's share (`unitMaxHp`), which is the
  // bar every heal in the game fills.
  const room = maxHp - unit.hp;
  const sum = foldUnitHeal(lines);
  if (sum > room) lines.push({ label: 'Capped at full health', amount: room - sum });
  return lines;
}

/** The one sum of `explainUnitHeal`'s lines: the health the unit gains. */
export function foldUnitHeal(lines: readonly UnitHealLine[]): number {
  let total = 0;
  for (const line of lines) total += line.amount;
  return total;
}

/**
 * What friendly walls on this unit's hex or on one of the six touching it mend
 * for it this turn: the Keep's line (the charters, 2026-09-04), one line a town.
 *
 * The **town's** reach rather than the unit's: the ring of six plus the centre,
 * which is the reach every other "beside this town" clause takes. Friendly
 * means the same seat; a Keep mends its own realm's soldiers only. Two Keeps in
 * reach both pay, and the cap in `explainUnitHeal` still applies to the sum.
 *
 * It reads `buildingAdjacentHeal` (`buildingEffects.ts`), so nothing here names
 * a keep, and it walks `state.cities` in founding order, like every other sweep.
 * It was `keepHeal` in `turn.ts` until the heal moved here.
 */
function keepHealLines(state: GameState, unit: Unit): UnitHealLine[] {
  const lines: UnitHealLine[] = [];
  const from = getTileAt(state.map, unit.col, unit.row);
  if (!from) return lines;
  const eye = tileHex(from);
  for (const city of state.cities) {
    if (city.ownerId !== unit.ownerId) continue;
    const seat = getTileAt(state.map, city.col, city.row);
    if (!seat || wrappedDistance(state.map, eye, tileHex(seat)) > 1) continue;
    for (const line of buildingAdjacentHeal(townShelf(state, city))) {
      lines.push({ label: `${line.source} · ${city.name}`, amount: line.amount });
    }
  }
  return lines;
}

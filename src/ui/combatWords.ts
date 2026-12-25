/**
 * The words for a fight that another seat started against one of your units.
 *
 * A unit that dies attacking you is your kill, and a beaten barbarian may join
 * you (Blood Brothers). The notice says so, because the cards that count kills
 * pay for both.
 */
import type { CombatOutcome } from '../sim/combat';

/** What your unit did, after its name: "was attacked by a warrior", for example. */
export function attackOutcomeWords(
  combat: Pick<CombatOutcome, 'attackerId' | 'attackerSurvived' | 'capturedUnitId'>,
  attacker: string,
): string {
  if (combat.capturedUnitId === combat.attackerId) return `beat ${attacker} that attacked it, and it joined you`;
  if (!combat.attackerSurvived) return `killed ${attacker} that attacked it`;
  return `was attacked by ${attacker}`;
}

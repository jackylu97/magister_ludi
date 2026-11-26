/** Recorded positions under modified card tables must not load under other rules. */
// @ts-expect-error Node is provided by the test runner and fixture recorder.
import { createHash } from 'node:crypto';
import { ORDER_IDS, orderDef } from '../../src/sim/statecraftData';
import { stockStandardDecks } from './statecraftHelpers';

export type RecordedRules = 'stockedDecks';

export function installRecordedRules(rules?: RecordedRules): () => void {
  return rules === 'stockedDecks' ? stockStandardDecks() : () => {};
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b))
      .map(([key, item]) => [key, canonical(item)]));
  }
  return value;
}

/** Key order can change when fixture helpers restore optional data fields. */
export function recordedRulesKey(): string {
  return createHash('sha256').update(JSON.stringify(canonical(ORDER_IDS.map(id => [id, orderDef(id)])))).digest('hex') as string;
}

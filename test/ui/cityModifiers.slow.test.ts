/** Check city breakdowns on saved early and mature empires. */
import { describe, expect, it } from 'vitest';

import { readCity, readEmpire } from '../../src/sim/readings';
import { CITY_YIELD_KEYS } from '../../src/sim/resourceData';
import { foldCity } from '../../src/sim/yields/town';
import { chipLedgerRows } from '../../src/ui/cityPanel';
import { recordedGame } from '../sim/recordedGameHelpers';

describe('every chip’s list adds up to the chip in a played game', () => {
  it('folds to the banked figure for every town and every chip, with nothing unaccounted', () => {
    let checked = 0;
    for (const turn of [41, 81]) {
      const { state } = recordedGame('six-duel', turn);
      expect(state.cities.length).toBeGreaterThan(1);
      for (const city of state.cities) {
        const quote = readCity(state, city);
        const banked = readEmpire(state, city.ownerId).towns.find((town) => town.city.id === city.id);
        for (const key of CITY_YIELD_KEYS) {
          const ledger = chipLedgerRows(state, city, quote, key);
          const where = `turn ${state.turn}, ${city.name}, ${key}`;
          expect(ledger.total, where).toBe(foldCity(state, city, [], city.queue[0], quote)[key]);
          if (banked !== undefined) expect(ledger.total, where).toBe(banked.total[key]);
          let fold = 0;
          for (const row of ledger.rows) fold += row.amount;
          expect(Math.abs(fold - ledger.total), where).toBeLessThan(1e-9);
          expect(
            ledger.rows.filter((row) => row.kind === 'unaccounted').map((row) => row.amount),
            where,
          ).toEqual([]);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

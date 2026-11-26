/**
 * The wide-play rows (batch H13 — `docs/flags.md`, "Rulings 2026-09-07 — the
 * early-pacing doc, marked", items cc and ee and the Throne half of dd;
 * `docs/early-pacing.md` §2c–2e).
 *
 * Every row of this batch is a **JSON row** — nothing in the card vocabulary
 * moved, and that claim is the whole point of the file. Six Orders, one
 * Doctrine and two building rows are carried here from the data to the ledger
 * they touch, because "the shape already existed" is a promise nobody has to
 * keep until somebody spends it: `foundingRider.building` had stood unread by
 * any live row since the card pass of 2026-09-03 took The Founders' Road's free
 * Monument away, and a `countScaled` on a `oncePerEmpire` building's own
 * `effects` had never been asked for authority before the Throne asked.
 *
 * It is a file of its own rather than a section of `statecraft.test.ts` for the
 * ordinary reason: that file is the vocabulary's own register and this is one
 * batch's rows.
 */
import { describe, expect, it } from 'vitest';

import { buildingDef } from '../../src/sim/buildingData';
import {
  cityTile,
  foundCityAt,
} from '../../src/sim/cities';

import { hexDistance } from '../../src/sim/hex';
import { tileHex } from '../../src/sim/map';
import {
  explainAuthority,
  foldMeter,
} from '../../src/sim/meters';
import {
  describeCard,
} from '../../src/sim/statecraft';

import { type City, type GameState, bumpRevision } from '../../src/sim/state';
import { found, game } from './statecraftHelpers';

/** The empire's writ, as the meter folds it. */
function writ(state: GameState, playerId: number): number {
  return foldMeter(explainAuthority(state, playerId));
}

/**
 * Founds N more towns for a seat on dry land, four hexes clear of every town
 * already standing — far enough apart that no two colonies share a work radius
 * and the citizen assignment of one cannot move the yields of another.
 */
function colonise(state: GameState, playerId: number, count: number): City[] {
  const made: City[] = [];
  for (const tile of state.map.tiles) {
    if (made.length === count) break;
    if (tile.terrain === 'ocean' || tile.terrain === 'coast' || tile.terrain === 'mountain') {
      continue;
    }
    const site = tileHex(tile);
    const clear = state.cities.every(
      (city) => hexDistance(site, tileHex(cityTile(state.map, city))) > 4,
    );
    if (!clear) continue;
    made.push(foundCityAt(state, playerId, tile));
  }
  expect(made, 'the bench had room for the colonies').toHaveLength(count);
  return made;
}

// --- the Monument and the Throne (rulings n, dd) -----------------------------

describe('the writ the stones supply', () => {
  /**
   * Ruling (n): the Monument carries a point of writ again, so a fourth town in
   * Æra I is reachable the moment the first three have theirs. Read off the row
   * rather than written down here — `buildingCapacity` names no building and
   * this test should not either.
   */
  it('pays a point of writ for every Monument standing', () => {
    const g = game();
    const capital = found(g.state, 0);
    const capacity = buildingDef('monument').authorityCapacity;
    expect(capacity, 'the Monument declares one').toBe(1);

    const bare = writ(g.state, 0);
    capital.buildings.push('monument');
    bumpRevision(g.state);
    expect(writ(g.state, 0)).toBe(bare + 1);

    const [second, third] = colonise(g.state, 0, 2);
    const three = writ(g.state, 0);
    second!.buildings.push('monument');
    bumpRevision(g.state);
    third!.buildings.push('monument');
    bumpRevision(g.state);
    // One line, counting the type — "Monuments ×3" — and worth three.
    expect(writ(g.state, 0)).toBe(three + 2);
    const line = explainAuthority(g.state, 0).find((entry) => entry.source.includes('Monument'));
    expect(line?.value).toBe(3);
  });

  /**
   * Ruling (dd), the effect half: the Throne's flat five writ becomes **three,
   * and one more for every three cities held**. The second clause is a
   * `countScaled` on the row's own `effects` — a `oncePerEmpire` building is
   * read once per realm by `liveEffects`, which is what lets it say "cities you
   * hold" without being counted once per town.
   */
  it('seats the Throne at three, and widens it by one for every three towns', () => {
    const g = game();
    const capital = found(g.state, 0);
    expect(buildingDef('imperialThrone').authorityCapacity).toBe(3);

    const bare = writ(g.state, 0);
    capital.buildings.push('imperialThrone');
    bumpRevision(g.state);
    // One town: three flat, and nothing from the count.
    expect(writ(g.state, 0)).toBe(bare + 3);

    /** The counted line alone — the flat three is `buildingCapacity`'s own. */
    const counted = (): number =>
      explainAuthority(g.state, 0).find(
        (entry) =>
          entry.source.includes(buildingDef('imperialThrone').name) && entry.source.includes('×'),
      )?.value ?? 0;

    expect(counted(), 'one town buys no helping').toBe(0);
    colonise(g.state, 0, 2);
    expect(counted(), 'three towns, one helping').toBe(1);
    colonise(g.state, 0, 3);
    expect(counted(), 'six towns, two').toBe(2);
  });

  /** Both halves are printed, or the card lies by omission. */
  it('prints the Throne as three flat and one for every three', () => {
    const clauses = describeCard('imperialThrone').map((clause) => clause.text);
    expect(clauses.some((text) => text.includes('+3 authority capacity'))).toBe(true);
    expect(clauses.some((text) => /authority.*3 cities|3 cities.*authority/.test(text))).toBe(true);
  });
});

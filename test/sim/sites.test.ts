/**
 * **The site reading** — `docs/flags.md` item (ttttt), 2026-09-15.
 *
 * The user: *"could we implement a map icon for recommended city settlement
 * locations, like in civ? hovering over it should give some indicator… It should
 * only appear in the settler lens."*
 *
 * The ruling's own words are "one reading, shared", and that is what this file
 * is written to pin. Four claims, each of which could be false while every
 * number on the board still added up:
 *
 *   1. **The total is the fold of the list** (rule 5). A line folded without
 *      being printed would balance and would be invisible, and the marker's
 *      whole promise is that the sentence under the cursor is the reason for the
 *      mark on the ground.
 *   2. **The gates belong to the sweep, not to the reading.** `rankSites` shows
 *      nothing on ground the rules refuse a city on and nothing on ground this
 *      seat has never charted; `explainSite` itself has no opinion about either,
 *      which is what lets the bot ask it about a hex it is only considering.
 *   3. **A seam pays the ledger only where the empire could be told about it**,
 *      and the *whole* list of seams is carried beside the nameable half — the
 *      two readers want opposite halves of the reveal gate and both are in the
 *      one reading.
 *   4. **The memo is the revision.** One sweep per revision, and a fresh one the
 *      moment the world moves.
 *
 * Core tier: a fold over one small board, plus the memo's identity check.
 */

import { describe, expect, it } from 'vitest';

import { getTileAt, mapRange, offsetToAxial, tileIndex, wrappedDistance, tileHex } from '../../src/sim/map';
import { readSites } from '../../src/sim/readings';
import { RULES } from '../../src/sim/rulesData';
import {
  explainSite,
  foldSite,
  rankSites,
  siteWorth,
} from '../../src/sim/sites';
import { foundingErrorAt } from '../../src/sim/cities';
import { EXPLORED, HIDDEN, isExploredBy } from '../../src/sim/visibility';
import { type GameState, bumpRevision, playerById } from '../../src/sim/state';
import { foldTileLines, explainTileYield, yieldContextFor } from '../../src/sim/yields/hex';
import { recordedGame } from './recordedGameHelpers';
import { game } from './statecraftHelpers';

/** A hex the seat's settler is standing beside, charted and legal to found on. */
function openGround(state: ReturnType<typeof game>['state']) {
  const settler = state.units.find((unit) => unit.ownerId === 0)!;
  const here = getTileAt(state.map, settler.col, settler.row)!;
  for (const tile of mapRange(state.map, tileHex(here), 3)) {
    if (foundingErrorAt(state, 0, tile) === null) return tile;
  }
  return here;
}

describe('the site reading', () => {
  it('folds its own list, and prints every line it folded', () => {
    const { state } = game();
    const site = explainSite(state, 0, openGround(state));
    expect(site.total).toBe(foldSite(site.lines));
    // Not vacuous: a site always prints the ground a young town would work, and
    // that line is the fold of the hexes it counted.
    expect(site.lines.length).toBeGreaterThan(0);
    expect(site.lines[0]!.label).toMatch(/ground a young town would work/);
  });

  it('counts the hexes a young town would have hands for, not the whole ring', () => {
    const { state } = game();
    const site = explainSite(state, 0, openGround(state));
    const ring = mapRange(state.map, tileHex(openGround(state)), RULES.sites.ringRadius).length;
    expect(site.ring).toHaveLength(ring);
    // The printed ground line is the best few of them, never all of them.
    expect(RULES.sites.workedHexes).toBeLessThan(ring);
    expect(site.lines[0]!.label).toContain(`${RULES.sites.workedHexes} hexes`);
  });

  it('weighs a hex through the rules’ one table, and the ring carries the answer', () => {
    const { state } = game();
    const site = explainSite(state, 0, openGround(state));
    for (const hex of site.ring) {
      const tile = getTileAt(state.map, hex.col, hex.row)!;
      // The weighing is the sim's, and the ring row already holds it — which is
      // exactly what stops the bot from applying a second table of its own.
      // Through the **seat's** own eyes, never the omniscient reading: that is
      // rule 5's ctx clause, and it is the difference this line would miss if it
      // asked `explainTileYield` with no context at all.
      expect(hex.worth).toBeCloseTo(
        siteWorth(foldTileLines(explainTileYield(tile, yieldContextFor(state, 0)))),
        6,
      );
      expect(hex.yields.food).toBeGreaterThanOrEqual(0);
    }
  });

  it('carries the whole list of seams beside the nameable half', () => {
    const { state } = game();
    const here = openGround(state);
    const ring = mapRange(state.map, tileHex(here), RULES.sites.ringRadius);
    // A seam nobody can name yet, planted on a ring hex that is not the centre.
    const seat = ring.find((tile) => tile.col !== here.col || tile.row !== here.row)!;
    seat.resource = 'iron';
    bumpRevision(state);
    const site = explainSite(state, 0, here);
    // It is *there* — the settler's own appraisal reads this half, because a
    // seam is worth holding whether or not the empire has heard of it.
    expect(site.seams.map((seam) => seam.id)).toContain('iron');
    // And it pays the printed ledger nothing until the empire can name it.
    expect(site.strategics).not.toContain('iron');
    expect(site.lines.map((line) => line.label).join(' ')).not.toMatch(/Iron in reach/);

    const player = playerById(state, 0)!;
    if (!player.techsResearched.includes('bronzePanoply')) {
      player.techsResearched.push('bronzePanoply');
    }
    bumpRevision(state);
    const seeing = explainSite(state, 0, here);
    expect(seeing.strategics).toContain('iron');
    expect(seeing.total).toBeGreaterThan(site.total);
  });

  it('has no opinion about foundability — that is the sweep’s', () => {
    const { state } = game();
    // A hex the rules refuse (a town's own) still reads as ground, because the
    // bot asks this of hexes it is only considering and a refusal is a different
    // question with a different answer.
    const settler = state.units.find((unit) => unit.ownerId === 0)!;
    const here = getTileAt(state.map, settler.col, settler.row)!;
    const site = explainSite(state, 0, here);
    expect(site.total).toBe(foldSite(site.lines));
    expect(site.ring.length).toBeGreaterThan(1);
  });
});

describe('the sweep', () => {
  it('recommends nothing the rules would refuse a city on', () => {
    const { state } = game();
    for (const candidate of rankSites(state, 0)) {
      const tile = getTileAt(state.map, candidate.col, candidate.row)!;
      expect(
        foundingErrorAt(state, 0, tile),
        `(${candidate.col},${candidate.row}) is recommended and refused`,
      ).toBeNull();
    }
  });

  it('recommends nothing on ground this seat has never charted', () => {
    const { state } = game();
    // Give the settler enough known ground to find at least one site above the score floor.
    state.visibility[0]!.fill(EXPLORED);
    bumpRevision(state);
    for (const candidate of rankSites(state, 0)) {
      expect(
        isExploredBy(state, 0, candidate.col, candidate.row),
        `(${candidate.col},${candidate.row}) is recommended and unseen`,
      ).toBe(true);
    }
    // And it is the chart that is doing it: black out the map and the list goes
    // empty, on a board where nothing else moved.
    expect(rankSites(state, 0).length).toBeGreaterThan(0);
    state.visibility[0]!.fill(HIDDEN);
    bumpRevision(state);
    expect(rankSites(state, 0)).toHaveLength(0);
  });

  it('leaves enough space to found every recommended city', () => {
    const { state } = game();
    state.visibility[0]!.fill(EXPLORED);
    bumpRevision(state);
    const marks = rankSites(state, 0);
    expect(marks.length).toBeGreaterThan(1);
    for (const [i, mark] of marks.entries()) {
      for (const other of marks.slice(i + 1)) {
        expect(wrappedDistance(state.map, offsetToAxial(mark.col, mark.row), offsetToAxial(other.col, other.row)))
          .toBeGreaterThanOrEqual(RULES.cities.minCitySpacing);
      }
    }
  });

  it('prices the nearest charted camp and limits the extra hill score', () => {
    const { state } = game();
    const tile = openGround(state);
    const ring = mapRange(state.map, tileHex(tile), RULES.sites.ringRadius);
    for (const near of ring) near.hills = true;
    const campTile = ring.find(near => wrappedDistance(state.map, tileHex(near), tileHex(tile)) === 2)!;
    state.camps = [{ col: campTile.col, row: campTile.row, foundedTurn: 1 }];
    state.visibility[0]!.fill(HIDDEN);
    bumpRevision(state);
    const hidden = explainSite(state, 0, tile);
    expect(hidden.nearbyCampDistance).toBeUndefined();
    state.visibility[0]!.fill(EXPLORED);
    bumpRevision(state);
    const seen = explainSite(state, 0, tile);
    expect(seen.nearbyCampDistance).toBe(2);
    expect(seen.total).toBe(hidden.total - RULES.sites.campRiskPerStep);
    expect(seen.lines.find(line => line.label.includes('hill'))?.value).toBe(RULES.sites.hillBonusLimit * RULES.sites.hills);
  });

  it('keeps unknown ring terrain and unrevealed resources out of the player reading', () => {
    const { state } = game();
    state.visibility[0]!.fill(EXPLORED);
    bumpRevision(state);
    const first = rankSites(state, 0)[0]!;
    const outer = first.reading.ring.find(hex => hex.steps === 2)!;
    const hidden = getTileAt(state.map, outer.col, outer.row)!;
    state.visibility[0]![hidden.row * state.map.width + hidden.col] = HIDDEN;
    const centre = getTileAt(state.map, first.col, first.row)!;
    centre.resource = 'iron';
    playerById(state, 0)!.techsResearched = playerById(state, 0)!.techsResearched.filter(id => id !== 'bronzePanoply');
    bumpRevision(state);
    const before = rankSites(state, 0);
    expect(before.length).toBeGreaterThan(0);
    for (const site of before) {
      expect(site.reading.seams.some(seam => seam.id === 'iron')).toBe(false);
      expect(site.reading.ring.some(hex => hex.col === hidden.col && hex.row === hidden.row)).toBe(false);
    }
    hidden.resource = 'silk';
    hidden.hills = !hidden.hills;
    bumpRevision(state);
    expect(rankSites(state, 0)).toEqual(before);
  });

  it('ranks expansion sites best first after the first settler moves', () => {
    const { state } = game();
    state.units.find(u => u.ownerId === 0 && u.type === 'settler')!.movesLeft = 0;
    state.visibility[0]!.fill(EXPLORED);
    bumpRevision(state);
    const ranked = rankSites(state, 0);
    expect(ranked.length).toBeLessThanOrEqual(RULES.ui.recommendedSites);
    expect(ranked.length).toBeGreaterThan(0);
    for (let index = 1; index < ranked.length; index++) {
      expect(ranked[index - 1]!.reading.total).toBeGreaterThanOrEqual(ranked[index]!.reading.total);
    }
    // And every one of them clears the floor: a recommendation of the least bad
    // hex on a bad continent is worse than no recommendation.
    for (const candidate of ranked) {
      expect(candidate.reading.total).toBeGreaterThanOrEqual(RULES.sites.scoreFloor);
    }
  });
});

describe('the memo is the revision', () => {
  it('sweeps once until the world moves, and again the moment it does', () => {
    const { state } = game();
    const held = readSites(state, 0);
    expect(readSites(state, 0)).toBe(held);
    bumpRevision(state);
    const fresh = readSites(state, 0);
    expect(fresh).not.toBe(held);
    // A fresh list and the same answer: the memo is a cache and never a rule.
    expect(fresh.map((row) => `${row.col},${row.row}`)).toEqual(
      held.map((row) => `${row.col},${row.row}`),
    );
  });
});

describe('the land a new town would get', () => {
  /** The audit's board: towns of seat 0 hold four of the best seven hexes near (40, 34). */
  const audit = (): GameState => recordedGame('six-standard', 81).state;
  const siteOf = (state: GameState) => explainSite(state, 0, getTileAt(state.map, 40, 34)!);

  it('counts no hex that another town works', () => {
    const state = audit();
    const site = siteOf(state);
    const best = [...site.ring].sort((a, b) => b.worth - a.worth || a.at - b.at).slice(0, RULES.sites.workedHexes);
    const taken = new Set(state.cities.flatMap((city) => city.workedTiles.map((cell) => `${cell.col},${cell.row}`)));
    const worked = best.filter((hex) => taken.has(`${hex.col},${hex.row}`));
    expect(worked).toHaveLength(3);
    for (const hex of worked) expect(hex.held).toBe('ours');
    // The ground line is the fold of the free hexes alone, best first.
    const free = site.ring.filter((hex) => hex.held === undefined).sort((a, b) => b.worth - a.worth || a.at - b.at);
    const counted = free.slice(0, RULES.sites.workedHexes);
    expect(site.lines[0]!.value).toBeCloseTo(counted.reduce((sum, hex) => sum + hex.worth, 0), 9);
    expect(site.food).toBeCloseTo(counted.reduce((sum, hex) => sum + hex.yields.food, 0), 9);
    expect(site.oursOfBest).toBe(4);
  });

  it('gives no credit for a hex or a luxury inside a foreign border, and does for a town it would take', () => {
    const { state } = game();
    const here = openGround(state);
    const near = mapRange(state.map, tileHex(here), 1).find((tile) => tile !== here)!;
    near.terrain = 'grassland';
    near.resource = 'silk';
    bumpRevision(state);
    const free = explainSite(state, 0, here);
    expect(free.seams.map((seam) => seam.id)).toContain('silk');
    const foreign = { id: 999, ownerId: 1, col: near.col, row: near.row, workedTiles: [], buildings: [] };
    state.cities.push(foreign as never);
    state.tileOwner[tileIndex(state.map, near.col, near.row)] = 999;
    state.visibility[0]!.fill(EXPLORED);
    bumpRevision(state);
    const held = explainSite(state, 0, here);
    expect(held.ring.find((hex) => hex.at === tileIndex(state.map, near.col, near.row))!.held).toBe('foreign');
    expect(held.seams.map((seam) => seam.id)).not.toContain('silk');
    expect(held.total).toBeLessThan(free.total);
    expect(explainSite(state, 0, here, 999).total).toBeCloseTo(free.total, 9);
  });

  it('gives a free hex past the first ring to an older town of ours that is as near', () => {
    const state = audit();
    const reach = (seat: number, hex: { col: number; row: number }): number =>
      Math.min(...state.cities.filter((city) => city.ownerId === seat).map((city) =>
        wrappedDistance(state.map, tileHex(getTileAt(state.map, city.col, city.row)!), tileHex(getTileAt(state.map, hex.col, hex.row)!))));
    let older = 0;
    for (let seat = 0; seat < 6; seat++) {
      for (const site of rankSites(state, seat)) {
        for (const hex of site.reading.ring) {
          if (hex.steps === 0 || state.tileOwner[hex.at] !== null) continue;
          expect(hex.held).toBe(hex.steps > 1 && reach(seat, hex) <= hex.steps ? 'older' : undefined);
          if (hex.held === 'older') older += 1;
        }
      }
    }
    expect(older).toBeGreaterThan(0);
  });
});

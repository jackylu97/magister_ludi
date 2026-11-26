/** Check production completion against accumulated income. Seed distributions live in buildSinks.slow.test.ts; recorded replay lives in ledgerFold.slow.test.ts. */
import { describe, expect, it } from 'vitest';

import { unitProductionCost } from '../../src/sim/cities';
import { foldCity } from '../../src/sim/yields/town';
import type { Command } from '../../src/sim/commands';
import { type Game, createGame, dispatch } from '../../src/sim/game';
import { RULES } from '../../src/sim/rulesData';
import { unitDef } from '../../src/sim/unitData';

describe('pacing', () => {

  /**
   * A one-player standard map with its capital already planted on turn 1 — the
   * board both opening measurements start from.
   */
  function freshCapital(): Game {
    const game = createGame({
      seed: 4242,
      sizeName: 'standard',
      players: [{ name: 'Ada', color: '#d4502e', isHuman: true }],
    });
    const founder = game.state.units.find((unit) => unitDef(unit.type).foundsCity)!;
    expect(dispatch(game, {
      type: 'foundCity',
      playerId: 0,
      settlerUnitId: founder.id,
    }).ok).toBe(true);
    expect(game.state.cities).toHaveLength(1);
    return game;
  }

  it('turns a fresh capital into a scout at exactly its own rate', () => {
    // The arithmetic the price implies, on one seed: a city banks its
    // production every turn and the scout arrives the turn the basket covers
    // the cost. What is asserted is that relation, not a memorised turn count —
    // the turn count is what the relation *predicts* from the rate this seed
    // happens to open on.
    const game = freshCapital();
    const capital = game.state.cities[0]!;
    expect(game.state.turn).toBe(1);

    const opening = foldCity(game.state, capital).production;
    expect(dispatch(game, {
      type: 'setCityProduction',
      playerId: 0,
      cityId: capital.id,
      queue: [{ kind: 'unit', id: 'scout' }],
    } as Command).ok).toBe(true);

    // A **second** scout, because the opening kit is a settler and a scout since
    // the maintenance ruling (2026-08-28) — "does a scout exist" was true before
    // the first turn resolved and the loop measured nothing at all. Counting is
    // the fix rather than naming the piece: the claim is about the capital's
    // rate, and the capital's output is the scout that was not there before.
    const scouts = (): number => game.state.units.filter((unit) => unit.type === 'scout').length;
    const started = scouts();
    const built = (): boolean => scouts() > started;
    // The **priced** figure, not the row's: since 2026-09-06 (`docs/flags.md`
    // item y) every hammer price wears its age band, so the row's 13 is not what
    // the basket pays for a scout — `unitProductionCost` is, and it is what the
    // relation below has to be read against.
    const cost = unitProductionCost(game.state, 0, 'scout');
    // **Measured against the accumulated bank, not against one rate** — the
    // correction the settler case below already carries, and which this one now
    // needs for the same reason. A build long enough for the borders to reach a
    // new tile is a build in which the citizen assigner legitimately steps the
    // rate, and dividing by the first turn's figure would be asserting that
    // borders are slow. At the pre-ruling price of 13 the build was short enough
    // that the two readings agreed; at 16 they do not, and the accumulated one is
    // the honest half of the pair.
    const income: number[] = [];
    while (!built() && income.length < 10) {
      const banked = capital.hammerBasket;
      expect(dispatch(game, { type: 'endTurn', playerId: 0 }).ok).toBe(true);
      income.push(capital.hammerBasket - banked + (built() ? cost : 0));
    }
    const turns = income.length;
    // The first turn's bank *is* the opening yield — if those two ever disagree
    // the production pipeline has grown a second opinion about a city's rate.
    expect(income[0]).toBe(opening);
    // The first turn on which the banked income covers the price, which is the
    // turn the scout arrives.
    let banked = 0;
    let expected = Infinity;
    for (let turn = 1; turn <= turns; turn++) {
      banked += income[turn - 1]!;
      if (banked >= cost && expected === Infinity) expected = turn;
    }
    expect(turns, `${cost}⚙ off ${income.join('+')}`).toBe(expected);
    // A scout inside the first handful of turns, whatever the roll: the opening
    // is not allowed to become a scoutless one. Bound re-pinned 2026-08-28 with
    // the scout's ×1.4 cost rise (9 → 13⚙); it survives the Æra I band of
    // 2026-09-06 unmoved, because this capital's rate steps inside the build.
    expect(`scout on turn ${turns}`).toBe(`scout on turn ${Math.min(turns, 7)}`);
  }, 30_000);

  /**
   * The settler, measured the same way, and deliberately the expensive end of
   * the same scale: expansion is the strongest move in the game and it is meant
   * to cost a real share of the opening.
   *
   * The one thing the target has to bend around is `minCityPop`: a settler
   * cannot be *queued* in a size-1 city at all (`validateQueue` refuses it, and
   * a size-1 city with a settler at the front of its queue could never grow to
   * lift its own gate, because a settler halts growth). So "a fresh capital"
   * here means the earliest turn the game will actually accept the order — a
   * size-2 city.
   *
   * What is asserted is that the settler costs **exactly its price in hammers**
   * and not one turn more — the build ends on the first turn the city's own
   * banked income covers the cost. That is the design claim; an exact turn count
   * would be a fixture of the map generator, for the reason the scout test above
   * gives at length.
   *
   * It is phrased against the *accumulated* income rather than against a single
   * measured rate, and that is the correction Territory & gold forced. The rate
   * used to hold for the whole build because a queued settler halts growth, so
   * nothing could move the citizens; borders on Civ 6's curve now reach a new
   * tile inside a settler's build, the assigner re-seats a citizen onto it the
   * next turn, and the rate legitimately steps. A test that divided by the first
   * turn's rate would be asserting that borders are slow.
   */
  it('turns a size-2 capital into its first settler at exactly its own rate', () => {
    const game = freshCapital();
    const capital = game.state.cities[0]!;

    // Grow to the smallest size that may build one. Nothing is queued while it
    // grows, so the hammers it banks in the meantime are cleared first: this
    // test is about the settler's own build time, not about a head start.
    const minimum = unitDef('settler').minCityPop;
    let grew = 0;
    while (capital.population < minimum && grew < 30) {
      expect(dispatch(game, { type: 'endTurn', playerId: 0 }).ok).toBe(true);
      grew += 1;
    }
    expect(capital.population).toBe(minimum);
    // A band rather than a number, for the same reason as the ages. Over a
    // twenty-four seed sweep the capital reaches size 2 on a median of turn 9
    // and never later than 16 — the spread is the trade the start chooser now
    // makes, weighting production heavily enough (`starts.productionWeight`)
    // that a capital has hills in its inner ring, which is a food-poorer ring.
    expect(game.state.turn, `size ${minimum} on turn ${game.state.turn}`).toBeLessThanOrEqual(20);
    capital.hammerBasket = 0;

    /**
     * Queues a settler and runs until it is out, reporting the turns it took and
     * the hammers the city actually banked on each of them.
     *
     * The income is read off the *basket*, as the difference it moved by across
     * the resolution plus whatever the finished settler took out of it — never
     * off `foldCity` before the turn. That is the trap this test walked into
     * once already, twice over: a queued settler halts growth, and the citizen
     * assigner runs at the *top* of the resolution, so a figure taken a moment
     * earlier is a figure for the city as it was assigned last turn. The bank is
     * what actually paid for the unit, so the bank is what is measured.
     */
    const buildSettler = (cost: number): { turns: number; income: number[] } => {
      expect(dispatch(game, {
        type: 'setCityProduction',
        playerId: 0,
        cityId: capital.id,
        queue: [{ kind: 'unit', id: 'settler' }],
      } as Command).ok).toBe(true);
      const built = game.state.players[0]!.unitsBuilt.settler ?? 0;
      const income: number[] = [];
      while ((game.state.players[0]!.unitsBuilt.settler ?? 0) === built && income.length < 30) {
        const banked = capital.hammerBasket;
        expect(dispatch(game, { type: 'endTurn', playerId: 0 }).ok).toBe(true);
        const paid = (game.state.players[0]!.unitsBuilt.settler ?? 0) === built ? 0 : cost;
        income.push(capital.hammerBasket - banked + paid);
      }
      return { turns: income.length, income };
    };

    /** The first turn on which the banked income covers the price. */
    const turnsFor = (cost: number, income: number[]): number => {
      let banked = 0;
      for (let turn = 1; turn <= income.length; turn++) {
        banked += income[turn - 1]!;
        if (banked >= cost) return turn;
      }
      return Infinity;
    };

    const first = unitProductionCost(game.state, 0, 'settler');
    // Re-pinned batch P1: the settler is its own size at 36 hammers and stands
    // at the first column, so the first one a city raises costs the base.
    expect(first).toBe(RULES.production.unitSizeHammers.settler);
    const firstBuild = buildSettler(first);
    expect(firstBuild.income.every((rate) => rate > 0)).toBe(true);
    expect(firstBuild.turns, `${first}⚙ off ${firstBuild.income.join('+')}`).toBe(
      turnsFor(first, firstBuild.income),
    );
    expect(game.state.players[0]!.unitsBuilt.settler).toBe(1);

    // And the second is a whole increment dearer — the brake the escalation is
    // there to be, and it pays for that increment in hammers too.
    // The ladder climbs on the settler's own sized figure (batch P1): the
    // settler is opened at the first column, so the curve multiplies by one and
    // a rung is the base plus the increments, exactly.
    const rung = (built: number): number =>
      RULES.production.unitSizeHammers.settler + built * unitDef('settler').escalation!;
    const second = unitProductionCost(game.state, 0, 'settler');
    expect(second).toBe(rung(1));
    // The first settler's overflow is cleared for the reason the basket was
    // cleared before the first: this measures the second settler at *exactly*
    // its own rate, and a head start banked by the last one is not its rate.
    // The old prices happened to leave nothing over; the standard's do not
    // (batch P1, 2026-09-08 — 28 and 35 against the same income).
    capital.hammerBasket = 0;
    const secondBuild = buildSettler(second);
    expect(secondBuild.turns, `${second}⚙ off ${secondBuild.income.join('+')}`).toBe(
      turnsFor(second, secondBuild.income),
    );
    // The escalation is a real brake: the second settler costs strictly more
    // hammers than the first, and at an unchanged rate that is strictly more
    // turns — so the comparison is made at a rate held fixed, the first build's.
    expect(second).toBeGreaterThan(first);
    expect(turnsFor(second, firstBuild.income.concat(firstBuild.income))).toBeGreaterThan(
      firstBuild.turns,
    );
    expect(unitProductionCost(game.state, 0, 'settler')).toBe(rung(2));
    // The settler is the expensive end of the opening scale, whatever the
    // capital's roll — dearer than the scout, which since the soldiers' surcharge
    // of 2026-09-15 (`docs/flags.md` (mmmmm)) costs fifteen against its
    // twenty-eight rather than ten.
    expect(first).toBeGreaterThan(unitProductionCost(game.state, 0, 'scout'));
  }, 30_000);
});

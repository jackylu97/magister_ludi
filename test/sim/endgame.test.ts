/** Completion grants and the live empire buildings. Great Work commands,
 * timing, capture and replay are covered in greatWork.test.ts. */

import { describe, expect, it } from 'vitest';

import {
  BEAD_GRANT_IDS,
  BEAD_RULES,
  anyBeadDef,
  beadGrantDef,
  beadDataProblems,
} from '../../src/sim/beadData';
import { awardBeadGrant, beadGrantedTo, closeTheGreatWork } from '../../src/sim/beads';
import { BUILDING_IDS, buildingDef, grantsABead } from '../../src/sim/buildingData';
import { type Command } from '../../src/sim/commands';
import {
  foundCityAt,
  realiseItem,
} from '../../src/sim/cities';
import { dispatch, snapshotState } from '../../src/sim/game';
import { getTileAt } from '../../src/sim/map';
import {
  type City,
  type GameState,
  playerById,
  bumpRevision,
} from '../../src/sim/state';
import { cardCombatLines, cardUnitStat, explainCardCityYields } from '../../src/sim/statecraft';
import { buildError, hasAbility, opusOpen, worldTechReached } from '../../src/sim/tech';
import { unlockDataProblems } from '../../src/sim/techUnlocks';
import { BUILDING_UNLOCK_TECH, techDef } from '../../src/sim/techData';
import { cityBuildingLine, explainCityBuildings } from '../../src/sim/yields/town';
import { game } from './purchaseHelpers';

// --- harness ----------------------------------------------------------------

/**
 * The simulation's own text, through Vite's raw glob (`cathedral.test.ts`' note:
 * this project has no node typings and a source assertion is not worth a
 * dependency).
 */
const SIM_SOURCE = import.meta.glob(['../../src/sim/*.ts', '../../src/sim/*/*.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** The one row in the table that ends the game. Found by its marker, never named. */
const OPUS = BUILDING_IDS.find((id) => buildingDef(id).endsTheGame === true)!;

/** The technology the world must reach before anybody may begin it. */
const CLOSER = buildingDef(OPUS).worldUnlockTech!;

/**
 * The three alchemy buildings of the age IV build (2026-11-27): The Alembic,
 * Uraniborg and The Book of Fires. They took the places of the three bead
 * buildings. Each is a live row, one per empire, built and not bought, and each
 * needs another building in its own town. Derived from those markers, so a
 * fourth row of the same kind is covered without a test edit.
 */
const CAPSTONES = BUILDING_IDS.filter((id) => {
  const def = buildingDef(id);
  return def.oncePerEmpire === true && !def.retired && !def.purchaseOnly && def.requiresSite?.test === 'hasBuilding';
});

/**
 * The live rows that pay a bead when they are completed, through the
 * `{ grant: 'bead' }` completion grant. Since the age V build of 2026-11-27 these
 * are The Navy Royal (bought with gold) and The Brazen Head (built). Found by
 * their grant.
 */
const BEAD_PAYERS = BUILDING_IDS.filter((id) => !buildingDef(id).retired && grantsABead(id));

function found(state: GameState, playerId: number): City {
  const unit = state.units.find((u) => u.ownerId === playerId)!;
  return foundCityAt(state, playerId, getTileAt(state.map, unit.col, unit.row)!);
}

/** Hands one seat a technology outright. The tree is not what these tests are about. */
function learn(state: GameState, playerId: number, tech: string): void {
  const player = playerById(state, playerId)!;
  if (!player.techsResearched.includes(tech as never)) {
    player.techsResearched.push(tech as never);
    bumpRevision(state);
  }
}

/**
 * Fills a seat's rod, which is the *other* half of "may begin the Opus" since
 * the ruling of 2026-09-04 (schema 64): the world's technology opens the row and
 * the threshold opens it to an empire. Any bead row will do — the tally is the
 * fact — and the count comes off `BEAD_RULES` so a retuned threshold moves every
 * test in this file at once.
 */
function fillRod(state: GameState, playerId: number): void {
  const player = playerById(state, playerId)!;
  while (player.beads.length < BEAD_RULES.threshold) {
    player.beads.push({ id: 'theWagerOfThePurse', kind: 'grant', family: 'economic', turn: state.turn });
    bumpRevision(state);
  }
}

/** Aims a seat at a node with the beakers already banked, so the phase lands it. */
function aim(state: GameState, playerId: number, tech: string): void {
  const player = playerById(state, playerId)!;
  player.researching = tech as never;
  player.sciencePool = techDef(tech as never).cost;
}

/** Ends the turn for every seat, so the resolution runs. Returns the last result. */
function resolve(g: ReturnType<typeof game>) {
  let last = dispatch(g, { type: 'endTurn', playerId: 0 } as Command);
  for (const player of g.state.players) {
    if (player.id === 0 || player.barbarian) continue;
    last = dispatch(g, { type: 'endTurn', playerId: player.id } as Command);
  }
  return last;
}

// --- the fifth class --------------------------------------------------------

describe('a bead a thing hands over', () => {
  it('is a class of its own, with a source and no deed', () => {
    expect(BEAD_GRANT_IDS.length).toBeGreaterThan(0);
    for (const id of BEAD_GRANT_IDS) {
      const { kind, def } = anyBeadDef(id);
      expect(kind).toBe('grant');
      // No deed and no boon: the deed is whatever names it, and the bead *is*
      // the payment. Both absences are asserted rather than assumed, because a
      // row that grew either would be a second way to earn the same bead.
      expect('trigger' in def).toBe(false);
      expect('deed' in def).toBe(false);
      expect('boon' in def).toBe(false);
      expect(beadGrantDef(id).source.length).toBeGreaterThan(0);
    }
  });

  it('is once per empire, not once in the world', () => {
    const g = game();
    const id = BEAD_GRANT_IDS[0]!;

    expect(awardBeadGrant(g.state, 0, id)).not.toBeNull();
    expect(beadGrantedTo(g.state, id, 0)).toBe(true);
    // The same seat, refused — a reward is not something an empire wins twice.
    expect(awardBeadGrant(g.state, 0, id)).toBeNull();
    // A different seat, paid — which is the whole reason the class exists.
    expect(beadGrantedTo(g.state, id, 1)).toBe(false);
    expect(awardBeadGrant(g.state, 1, id)).not.toBeNull();
    expect(playerById(g.state, 0)!.beads).toHaveLength(1);
    expect(playerById(g.state, 1)!.beads).toHaveLength(1);
  });

  it('never reaches the wild, like every other bead', () => {
    const g = game();
    const wild = g.state.players.find((p) => p.barbarian);
    if (!wild) return;
    expect(awardBeadGrant(g.state, wild.id, BEAD_GRANT_IDS[0]!)).toBeNull();
  });

  it('leaves the catalogue and the unlock tables consistent', () => {
    expect(beadDataProblems()).toEqual([]);
    // The dangling-id check lives in `techUnlocks.ts` because the two tables
    // that name a bead hold `BeadGrantId` as a type only.
    expect(unlockDataProblems()).toEqual([]);
  });
});

// --- the Opus's unlock ------------------------------------------------------

describe('the retired victory building', () => {
  it('cannot be queued even with Alchemy and enough beads', () => {
    const g = game();
    learn(g.state, 0, CLOSER);
    fillRod(g.state, 0);
    const town = found(g.state, 0);
    const before = snapshotState(g.state);
    const result = dispatch(g, { type: 'setCityProduction', playerId: 0, cityId: town.id, queue: [{ kind: 'building', id: OPUS }] });
    expect(result.ok).toBe(false);
    expect(snapshotState(g.state)).toBe(before);
    expect(BUILDING_IDS.filter(id => !buildingDef(id).retired && buildingDef(id).endsTheGame)).toEqual([]);
  });

  it('derives the global age from the completed technology', () => {
    const g = game();
    expect(opusOpen(g.state)).toBe(false);
    expect(worldTechReached(g.state, CLOSER)).toBe(false);
    learn(g.state, 1, CLOSER);
    expect(opusOpen(g.state)).toBe(true);
    expect(JSON.stringify(snapshotState(g.state))).not.toContain('opusOpen');
  });

  it('keeps the retired building name out of simulation algorithms', () => {
    for (const [path, text] of Object.entries(SIM_SOURCE)) {
      if (path.endsWith('/buildingData.ts')) continue;
      expect(text.includes(`'${OPUS}'`), path).toBe(false);
      expect(text.includes(`"${OPUS}"`), path).toBe(false);
    }
  });
});

// --- the announcement -------------------------------------------------------

describe('the finish line announces itself, once', () => {
  it('rides out on the command that opened it and on no other', () => {
    const g = game();
    aim(g.state, 1, CLOSER);

    const opened = resolve(g);
    expect(opened.ok).toBe(true);
    expect(playerById(g.state, 1)!.techsResearched).toContain(CLOSER);
    expect(opened.ok && opened.opusOpened).toBe(true);

    // Still open next turn, and deliberately silent: the field is a *diff*, so a
    // reload cannot re-announce a moment a decade old.
    const after = resolve(g);
    expect(opusOpen(g.state)).toBe(true);
    expect(after.ok && after.opusOpened).toBeUndefined();
  });

  it('says nothing on an ordinary turn before the closer lands', () => {
    const g = game();
    const quiet = resolve(g);
    expect(quiet.ok && quiet.opusOpened).toBeUndefined();
  });
});

// --- the closing bead and the Long Count's die ------------------------------

describe('Alchemy opens the age without a bead reward', () => {
  it('leaves both completers at their existing bead counts', () => {
    const g = game();
    expect(techDef(CLOSER).paysBead).toBeUndefined();
    const before = g.state.players.map(player => player.beads.length);
    for (const playerId of [0, 1]) {
      aim(g.state, playerId, CLOSER);
      resolve(g);
      expect(playerById(g.state, playerId)!.techsResearched).toContain(CLOSER);
      expect(playerById(g.state, playerId)!.beads).toHaveLength(before[playerId]!);
    }
  });
});

/**
 * Re-aimed 2026-09-06 (schema 71, `docs/history/fewer-things.md` §1). The Long Count
 * used to pay a die of the Magister for every age its holder entered; the dice
 * are gone from the game entirely and what the node carries in their place is
 * the **reroll's door** (`docs/history/tech-gifts.md` §2), which is a gate a verb asks
 * about rather than a payout a resolution makes. So the three tests that stood
 * here — a die paid, none paid to a seat without the count, none paid for an age
 * already behind you — have nothing left to weigh, and what is pinned instead is
 * that entering an age pays the node nothing at all.
 */
describe('the Long Count, after the dice', () => {
  const COUNTER = 'theLongCount';
  const NEWER = 'ironWorking'; // Æra III — a node that raises `highestAge` from 2.

  it('pays nothing for an age entered while it is held', () => {
    const g = game();
    learn(g.state, 0, 'bronzePanoply');
    learn(g.state, 0, COUNTER);
    const before = structuredClone(playerById(g.state, 0)!);

    aim(g.state, 0, NEWER);
    resolve(g);
    const after = playerById(g.state, 0)!;
    // The banks the node used to pay into are where they were: the age entered
    // and the count is owed nothing for it. The **bead** is not one of them —
    // being first into an age is a feat of the race and always was, and it is
    // paid whether or not this node is held.
    expect(after.gold).toBe(before.gold);
    expect(after.faithPool).toBe(before.faithPool);
    expect(after.pantheon.rungs).toBe(before.pantheon.rungs);
  });

  it('still opens the reroll it now carries', () => {
    const g = game();
    learn(g.state, 0, COUNTER);
    expect(hasAbility(g.state, 0, 'theLongCount')).toBe(true);
  });
});

// --- the alchemy buildings ---------------------------------------------------

describe('an empire building is one per empire', () => {
  const id = CAPSTONES[0]!;
  function prepared() {
    const g = game();
    const town = found(g.state, 0);
    learn(g.state, 0, BUILDING_UNLOCK_TECH.get(id)!);
    const site = buildingDef(id).requiresSite;
    if (site?.test === 'hasBuilding') town.buildings.push(site.building);
    bumpRevision(g.state);
    return { g, town };
  }
  it('keeps the three alchemy buildings, none of which pays a bead, and excludes the retired Opus', () => {
    expect(CAPSTONES).toHaveLength(3);
    expect(CAPSTONES).not.toContain(OPUS);
    for (const capstone of CAPSTONES) expect(grantsABead(capstone), capstone).toBe(false);
  });
  it('refuses a second copy once one stands', () => {
    const { g, town } = prepared();
    town.buildings.push(id);
    bumpRevision(g.state);
    expect(buildError(g.state, 0, 'building', id, town)).toContain('already stands');
  });
  it('refuses a second city while the first is building it', () => {
    const { g, town } = prepared();
    town.queue = [{ kind: 'building', id }];
    const second = foundCityAt(g.state, 0, getTileAt(g.state.map, town.col + 4, town.row)!);
    const site = buildingDef(id).requiresSite;
    if (site?.test === 'hasBuilding') second.buildings.push(site.building);
    bumpRevision(g.state);
    expect(buildError(g.state, 0, 'building', id, second)).toContain('already building');
    expect(buildError(g.state, 0, 'building', id, town)).toBeNull();
  });
  it('allows a rival to hold its own copy', () => {
    const { g, town } = prepared();
    found(g.state, 1).buildings.push(id);
    bumpRevision(g.state);
    expect(buildError(g.state, 0, 'building', id, town)).toBeNull();
  });
});

describe('an alchemy building wants its building in the same town', () => {
  /** The alchemy buildings. Each names a building as its site. */
  const GATED = CAPSTONES;

  it('names a Library, a University and an Alchemical Society, one for each', () => {
    // As ruled: The Alembic needs a Library, Uraniborg a University and The
    // Book of Fires an Alchemical Society.
    const sites = GATED.map((id) => (buildingDef(id).requiresSite as { building: string }).building);
    expect(sites.sort()).toEqual(['alchemicalSociety', 'library', 'university']);
  });

  it('refuses a town without it, and admits the one that has it', () => {
    const g = game();
    const town = found(g.state, 0);
    for (const id of GATED) {
      const site = buildingDef(id).requiresSite as { test: 'hasBuilding'; building: string };
      // The tree is not what this is about: hand the empire the node that opens
      // the row, then ask only about the ground.
      learn(g.state, 0, BUILDING_UNLOCK_TECH.get(id)!);
      const wanted = buildingDef(site.building as never).name;
      expect(buildError(g.state, 0, 'building', id, town)).toContain(wanted);
      town.buildings.push(site.building as never);
      bumpRevision(g.state);
      expect(buildError(g.state, 0, 'building', id, town)).toBeNull();
    }
  });
});

// --- what an alchemy building pays ------------------------------------------

describe('the three alchemy buildings pay what their rows say', () => {
  /** The alchemy building that passes the test. Found by what it does, not by name. */
  function workWith(test: (id: (typeof CAPSTONES)[number]) => boolean): (typeof CAPSTONES)[number] {
    const row = CAPSTONES.find(test);
    expect(row).toBeDefined();
    return row!;
  }

  it('The Alembic gives its own town +1 science for every two citizens', () => {
    const g = game();
    const town = found(g.state, 0);
    const alembic = workWith((id) => buildingDef(id).sciencePerPop > 0);
    town.population = 8;
    town.buildings.push(alembic);
    bumpRevision(g.state);
    const lines = explainCityBuildings(g.state, town)
      .filter((entry) => entry.building === alembic)
      .map((entry) => cityBuildingLine(entry, town.population));
    expect(lines.reduce((sum, line) => sum + line.science, 0)).toBe(4);
  });

  it('Uraniborg gives +3 science to each town with a University, and nothing to a town without one', () => {
    const g = game();
    const seat = found(g.state, 0);
    const other = foundCityAt(g.state, 0, getTileAt(g.state.map, seat.col + 4, seat.row)!);
    const uraniborg = workWith((id) => (buildingDef(id).effects ?? []).some((e) => e.kind === 'pays'));
    seat.buildings.push('university', uraniborg);
    bumpRevision(g.state);
    const paid = (city: City): number =>
      explainCardCityYields(g.state, city)
        .filter((line) => line.card === uraniborg)
        .reduce((sum, line) => sum + line.science, 0);
    expect(paid(seat)).toBe(3);
    expect(paid(other)).toBe(0);

    // The pay is read live: a University raised later pays at once.
    other.buildings.push('university');
    bumpRevision(g.state);
    expect(paid(other)).toBe(3);
  });

  it('The Book of Fires is worth six points of strength to every soldier, and mends nothing', () => {
    const g = game();
    const town = found(g.state, 0);
    const book = workWith((id) =>
      (buildingDef(id).effects ?? []).some((e) => e.kind === 'combatLine'),
    );
    const soldier = g.state.units.find((u) => u.ownerId === 0)!;
    const tile = getTileAt(g.state.map, soldier.col, soldier.row)!;
    const situation = {
      unit: soldier,
      side: 'attack' as const,
      tile,
      vsBarbarians: false,
      vsCity: false,
      targetHp: 10,
      targetMaxHp: 10,
    };
    expect(cardCombatLines(g.state, situation)).toHaveLength(0);

    town.buildings.push(book);
    bumpRevision(g.state);
    const lines = cardCombatLines(g.state, situation);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.amount).toBe(6);

    // The Alchemical Codex also healed a fortified unit by 5. The ruling took
    // that line away, so a fortified unit heals no faster here.
    soldier.fortified = true;
    expect(cardUnitStat(g.state, soldier, 'heal')).toBe(0);
  });

  it('hands over nothing on completion: no bead and no great person', () => {
    for (const id of CAPSTONES) {
      const g = game();
      const town = found(g.state, 0);
      const player = playerById(g.state, 0)!;
      const beads = player.beads.length;
      const realised = realiseItem(g.state, town, { kind: 'building', id });
      expect(realised.grants ?? [], id).toEqual([]);
      expect(player.beads, id).toHaveLength(beads);
      expect(town.buildings, id).toContain(id);
    }
  });
});

// --- a bead from a building --------------------------------------------------

describe('a bead-paying build pays through the beads system', () => {
  it('is two rows since the age V build: one bought and one built', () => {
    // The Navy Royal is bought. The Brazen Head (Automata) is built, and it pays
    // its bead through the same grant. The three bead buildings of the age IV
    // build became the alchemy buildings above, which pay no bead.
    expect(BEAD_PAYERS).toEqual(['theNavyRoyal', 'theBrazenHead']);
    expect(buildingDef('theNavyRoyal').purchaseOnly).toBe(true);
    expect(buildingDef('theBrazenHead').purchaseOnly).toBeUndefined();
  });

  it('banks the row its data names, once, and reports the second attempt', () => {
    // Every payer, each in a fresh game: the bought row and the built row pay
    // through the same grant.
    for (const payer of BEAD_PAYERS) {
      const g = game();
      const town = found(g.state, 0);
      const named = (buildingDef(payer).onComplete ?? []).find(
        (grant) => grant.grant === 'bead',
      ) as { bead: string };

      const first = realiseItem(g.state, town, { kind: 'building', id: payer });
      const paid = first.grants!.find((r) => r.grant === 'bead')!;
      expect(paid.done, payer).toBe(true);
      expect(playerById(g.state, 0)!.beads.map((b) => b.id), payer).toContain(named.bead);

      // A second copy pays nothing: the grant class is once per empire and the
      // report says so rather than the rod growing a twin.
      town.buildings.pop();
      const second = realiseItem(g.state, town, { kind: 'building', id: payer });
      expect(second.grants!.find((r) => r.grant === 'bead')!.done, payer).toBe(false);
      expect(
        playerById(g.state, 0)!.beads.filter((b) => b.id === named.bead),
        payer,
      ).toHaveLength(1);
    }
  });
});

describe('Projection completion', () => {
  it('does not replace an existing winner', () => {
    const g = game();
    const town = found(g.state, 0);
    g.state.winnerId = 1;
    expect(closeTheGreatWork(g.state, town).winnerId).toBeNull();
    expect(g.state.winnerId).toBe(1);
  });
});

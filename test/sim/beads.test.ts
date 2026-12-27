import { projectionError } from '../../src/sim/greatWork';
import { GREAT_WORK } from '../../src/sim/greatWorkData';
/** Current bead grants, victory gates, reports and world-age transitions. */
import { describe, expect, it } from "vitest";

import {
  BEAD_GRANT_IDS,
  BEAD_RULES,
  beadDataProblems,
} from "../../src/sim/beadData";
import {
  awardBeadGrant,
  beadsAwarded,
  runWorldClock,
} from "../../src/sim/beads";
import { currentWorldAge } from "../../src/sim/worldClock";
import { BUILDING_IDS, buildingDef } from "../../src/sim/buildingData";
import { TECH_IDS } from "../../src/sim/techData";

import { applyCommand } from "../../src/sim/commands";
import { foundCityAt } from "../../src/sim/cities";
import {
  dispatch,
  loadGame,
  replay,
  saveGame,
} from "../../src/sim/game";
import {
  type GameMap,
  type Tile,
  createMap,
  getTileAt,
} from "../../src/sim/map";

import {
  type City,
  type GameConfig,
  type GameState,
  bumpRevision,
} from "../../src/sim/state";
import { buildError } from "../../src/sim/tech";

import { END_OF_TURN_PHASES, runEndOfTurn } from "../../src/sim/turn";
import { resetVisibility } from "../../src/sim/visibility";
import { openEveryWar } from "./warHelpers";
import { createGame, newGame } from './newGameHelpers';

// --- the bench --------------------------------------------------------------

function config(over: Partial<GameConfig> = {}): GameConfig {
  return {
    seed: 7,
    sizeName: "duel",
    players: [
      { name: "Ada", color: "#a00", isHuman: true },
      { name: "Bors", color: "#00a", isHuman: false },
    ],
    ...over,
  };
}

function flatState(width = 16, height = 12): GameState {
  const state = newGame(config());
  state.map = createMap({ width, height, terrain: "grassland" });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(width * height).fill(null);
  state.units = [];
  state.nextEntityId = 1;
  // Every pair of real seats declares (schema 56): a blow between two empires
  // at peace is refused, and this bench is not about the refusal. See
  // `test/sim/warHelpers.ts`.
  openEveryWar(state);
  return state;
}

function at(map: GameMap, col: number, row: number): Tile {
  const tile = getTileAt(map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

function plant(
  state: GameState,
  ownerId: number,
  col: number,
  row: number,
): City {
  return foundCityAt(state, ownerId, at(state.map, col, row));
}

/**
 * Puts one seat into a **built** age, by handing it a technology that belongs to
 * it. Since the tree pass of 2026-08-30 the deck keys and the doc's numerals are
 * the same numbers: deck 3 is Æra III (Empire) and deck 4 is Æra IV
 * (Cathedrals). See `BeadAge`.
 */
function reachAge(state: GameState, playerId: number, age: 3 | 4): void {
  const player = state.players[playerId]!;
  const tech = age === 3 ? "mathematics" : "theology";
  if (!player.techsResearched.includes(tech)) player.techsResearched.push(tech);
  bumpRevision(state);
}

/**
 * Runs the world's clock — the whole of what an end of turn does to this table
 * since batch Q1 took the `beads` phase with the deeds it swept.
 */
function beat(state: GameState): void {
  runWorldClock(state);
}

// --- 1. the catalogue -------------------------------------------------------

describe("the bead catalogue", () => {
  it("is consistent", () => {
    expect(beadDataProblems()).toEqual([]);
  });

  it("contains the current wager and endgame grants", () => {
    const live = BEAD_GRANT_IDS;
    // The three building beads (The Star Chart, The Turning Heavens, The
    // Codex) left in the age IV build of 2026-11-27: their buildings became
    // alchemy buildings that grant no bead.
    expect(live).toEqual([
      "theGoldenBead",
      "theWagerOfArms",
      "theWagerOfTheMuse",
      "theWagerOfTheLamp",
      "theWagerOfThePurse",
      // Aqua Regia's two capture beads and The Brazen Head's joined on 2026-11-27.
      "brokenProjection", "beadMultiplication", "beadPanacea", "beadNavyRoyal", "beadAquaRegia", "beadRivalCapital", "beadBrazenHead", "beadRoyalArt", "beadSolveEtCoagula", "beadEmperorsAlchemists", "beadEmeraldTablet", "beadGreenLion", "beadTheatreOfTheWorld",
      // The Athanor of Prague, one of the wonders of The House of Salomon.
      "beadAthanorOfPrague",
    ]);

  });

  it("puts the world clock after renown and the wager after it, with no bead phase left", () => {
    // Re-aimed twice. Batch G1 lifted the clock out of the `beads` phase into a
    // phase of its own in the same seat; batch Q1 deleted the `beads` phase
    // itself, because a phase that dealt a card and swept a deed had neither
    // left to do. What must still hold is the order of the two that remain.
    const names = END_OF_TURN_PHASES.map((phase) => phase.name);
    expect(names.indexOf("worldClock")).toBe(names.indexOf("renown") + 1);
    expect(names.indexOf("wagers")).toBe(names.indexOf("worldClock") + 1);
    // And batch C1 put the `census` phase directly after the wagers: the leader's
    // Triumph pays renown, and both read a board the clock has settled. The
    // `beads` phase that followed is gone (batch Q1): nothing left to deal or sweep.
    expect(names.indexOf("census")).toBe(names.indexOf("wagers") + 1);
    expect(names).not.toContain("beads");
  });
});

// --- 2. nothing is dealt ----------------------------------------------------

describe("the deal", () => {
  it("is gone: the table carries the world’s register and nothing else", () => {
    // Batch Q1. `BeadTable` held four fields — two decks, two hands, the
    // register and the streak book — and the three that served the deeds went
    // with them. A field nothing writes is a question somebody will one day try
    // to answer.
    const state = newGame(config({ seed: 12 }));
    expect(Object.keys(state.beads)).toEqual(["claimed"]);
    expect(state.beads.claimed).toEqual([]);
  });

  it("spends none of the generator, so a seed is no longer a deal", () => {
    // The one thing the deal *did* to the rest of the game was consume rolls in
    // `newGame`. It consumes none now, which is the whole reason a v106 log does
    // not replay — and what this pins is that `newBeadTable` takes no generator
    // at all rather than quietly rolling and throwing the numbers away.
    const sims = import.meta.glob("../../src/sim/state.ts", {
      query: "?raw",
      import: "default",
      eager: true,
    }) as Record<string, string>;
    const body = Object.values(sims)[0]!;
    expect(body).toContain("function newBeadTable(): BeadTable {");
    expect(body).toContain("beads: newBeadTable(),");
  });

  it("replays byte for byte with no cards behind it", () => {
    const game = createGame(config({ seed: 9 }));
    for (let turn = 0; turn < 6; turn++) {
      for (const player of game.state.players) {
        if (player.barbarian) continue;
        dispatch(game, { type: "endTurn", playerId: player.id });
      }
    }
    const again = loadGame(saveGame(game));
    expect(JSON.stringify(again.state)).toBe(
      JSON.stringify(replay(game.config, game.log)),
    );
  });
});

describe("the world's clock", () => {
  it("opens an age when the countdown reaches nought", () => {
    const state = newGame(config());
    for (let turn = 0; turn < 3; turn++) {
      state.turn += 1;
      beat(state);
    }
    expect(currentWorldAge(state)).toBe(1);

    // A seat in Æra III starts the countdown that closes Æra I, but the world
    // stays in Æra I until the countdown runs out.
    reachAge(state, 1, 3);
    state.turn += 1;
    beat(state);
    expect(state.ageClose?.age).toBe(1);
    expect(currentWorldAge(state)).toBe(1);

    // The world changes age when the standing countdown ends.
    state.ageClose = { age: 2, turn: state.turn + 1 };
    state.turn += 1;
    beat(state);
    expect(currentWorldAge(state)).toBe(3);
  });


});

// --- 7. awaitsTech and the threshold ---------------------------------------

describe("a building shipped ahead of its age", () => {
  /**
   * **One row is in that state, and it is the register.** The cathedral, the
   * mint and the armoury were the three the tree pass of 2026-08-30 gave nodes
   * to; the re-cut of 2026-09-02 put the **Hall of Deeds** back into it from the
   * other end — the node that unlocked it is gone and the row is kept so a save
   * that raised one replays. The marker means the same thing either way ("no
   * technology opens this"), and the refusal is the same refusal.
   */
  it("names every row no technology opens", () => {
    const dormant = BUILDING_IDS.filter(
      (id) => buildingDef(id).awaitsTech === true,
    );
    expect(dormant).toEqual([]);
  });

  it("is still refused by both the queue and the treasury when a row asks for it", () => {
    const state = flatState();
    const city = plant(state, 0, 4, 4);
    // The unlock tech is checked first, so the seat has to be able to build the
    // row before the dormancy refusal is the one that answers.
    state.players[0]!.techsResearched = [...TECH_IDS];
    bumpRevision(state);
    const def = buildingDef("university") as { awaitsTech?: boolean };
    def.awaitsTech = true;
    try {
      expect(buildError(state, 0, "building", "university", city)).toMatch(
        /waits on a technology/,
      );
      const player = state.players[0]!;
      player.gold = 100000;
      const refused = applyCommand(state, {
        type: "purchaseItem",
        playerId: 0,
        cityId: city.id,
        item: { kind: "building", id: "university" },
        currency: "gold",
      });
      expect(refused.ok).toBe(false);
    } finally {
      delete def.awaitsTech;
    }
  });
});

describe("the threshold", () => {
  /** Puts `count` beads on a seat's rod. Any row will do; the tally is the fact. */
  const clack = (state: GameState, playerId: number, count: number): void => {
    const player = state.players[playerId]!;
    for (let i = 0; i < count; i++) {
      player.beads.push({
        id: "theWagerOfThePurse",
        kind: "grant",
        family: "economic",
        turn: 1,
      });
      bumpRevision(state);
    }
  };

  it('asks for no beads before Projection can begin', () => {
    // The user's ruling of 2026-12-15 (`docs/flags.md`): "there's no minimum
    // number of beads for the great work".
    const state = flatState();
    const city = plant(state, 0, 4, 4);
    const player = state.players[0]!;
    player.techsResearched.push(GREAT_WORK.openingTech);
    player.work = { points: GREAT_WORK.stagePoints * GREAT_WORK.stages.length,
      boons: ['earth', 'water', 'wood'].map(element => ({ element: element as 'earth' | 'water' | 'wood', turn: state.turn })) };
    bumpRevision(state);
    expect(player.beads).toHaveLength(0);
    expect(projectionError(state, 0, city.id)).toBeNull();
    clack(state, 0, 9);
    expect(projectionError(state, 0, city.id)).toBeNull();
  });

  it("no longer names a winner in the phase", () => {
    // The retired reading, pinned so it cannot come back by accident: a rod that
    // is full wins nothing until the great work is actually raised.
    const state = flatState();
    plant(state, 0, 4, 4);
    clack(state, 0, BEAD_RULES.threshold + 5);
    beat(state);
    expect(state.winnerId).toBeNull();
  });
});

// --- 8. the news ------------------------------------------------------------

/**
 * **Re-aimed by batch G1.** The news is unchanged — an age opens once and the
 * report says so — but the *moment* is: an age opens when a countdown reaches
 * nought (`worldClock.ts`), not when a seat researches something. So both
 * benches now stand a close on the very next turn rather than handing one seat
 * a technology and expecting the world to move.
 */
describe("the age opening", () => {
  it("rides out on the report and on the command result", () => {
    const state = flatState();
    plant(state, 0, 4, 4);
    // A quiet turn says nothing at all.
    expect(runEndOfTurn(state).beadAgeOpened).toBeUndefined();
    // Æra II closes on the turn about to resolve, so Æra III opens on it.
    state.ageClose = { age: 2, turn: state.turn + 1 };
    state.turn += 1;
    expect(runEndOfTurn(state).beadAgeOpened).toBe(3);
    // And once only: the age opened, and it does not open again.
    state.turn += 1;
    expect(runEndOfTurn(state).beadAgeOpened).toBeUndefined();
  });

  it("reaches the caller through endTurn", () => {
    const game = createGame(config({ seed: 3 }));
    game.state.ageClose = { age: 2, turn: game.state.turn };
    let opened: number | undefined;
    for (const player of game.state.players) {
      if (player.barbarian) continue;
      const result = applyCommand(game.state, {
        type: "endTurn",
        playerId: player.id,
      });
      if (result.ok && result.beadAgeOpened !== undefined)
        opened = result.beadAgeOpened;
    }
    expect(opened).toBe(3);
  });

  it("reports every age that opens, the first turn-over included", () => {
    // The fault of 2026-11-18 (`docs/flags.md`, "Age turn-over"): the report
    // was guarded by `isBeadAge`, which is true only for the two ages that held
    // a bead deck (III and IV). So Æra II opened in silence, and the age plate
    // and the wager sheet never rose at the first turn-over.
    const game = createGame(config({ seed: 3 }));
    for (const closing of [1, 2, 3] as const) {
      game.state.ageClose = { age: closing, turn: game.state.turn };
      let opened: number | undefined;
      for (const player of game.state.players) {
        if (player.barbarian) continue;
        const result = applyCommand(game.state, { type: "endTurn", playerId: player.id });
        if (result.ok && result.beadAgeOpened !== undefined) opened = result.beadAgeOpened;
      }
      expect(opened).toBe(closing + 1);
    }
  });
});

describe("every award reaches the caller", () => {
  it("rides out on the seat’s own diff, from the grant seam", () => {
    // Re-aimed by batch Q1: the sweep that used to pay a quest here is gone, so
    // the bead comes from the class that still hands one over. The news is the
    // *diff* either way — `Player.beads` is append-only and stamped — which is
    // why not one seam grew a parameter when the sweep went.
    const state = flatState();
    plant(state, 0, 4, 4);
    const mark = state.players[0]!.beads.length;
    // The Codex left with its building in the age IV build of 2026-11-27, so
    // the grant is The Panacea's, another bead an empire takes once.
    const award = awardBeadGrant(state, 0, "beadPanacea");
    expect(award?.name).toBe("The Panacea");
    expect(beadsAwarded(state.players[0]!, mark).map((one) => one.id)).toEqual([
      "beadPanacea",
    ]);
    // Once per empire, and on the world's register with the seat that took it.
    expect(awardBeadGrant(state, 0, "beadPanacea")).toBeNull();
    expect(state.beads.claimed.map((claim) => claim.id)).toEqual([
      "beadPanacea",
    ]);
  });
});

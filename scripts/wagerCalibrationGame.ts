import { aiConfigFor, clearSeatTuning, setAiTuning, type PersonaOverride } from '../src/ai/aiConfig';
import { nextBotCommand } from '../src/ai/bot';
import { driveBots } from '../src/ai/driver';
import { appraiseMilestoneWagers } from '../src/ai/wager';
import { BEAD_RULES } from '../src/sim/beadData';
import { createGame, type Game } from '../src/sim/game';
import { NEW_WORLD } from '../src/sim/mapgenData';
import { leaderDef, type LeaderId } from '../src/sim/leaderData';
import { foldScore, explainScore } from '../src/sim/score';
import { realPlayers } from '../src/sim/state';
import { readEmpireRates } from '../src/sim/readings';
import { greatWorkOpen } from '../src/sim/greatWorkGate';
import { isWagerBeadId } from '../src/sim/wagers';
import { currentWorldAge } from '../src/sim/worldClock';
import { milestoneOffer } from '../src/sim/wagerMilestones';
import { currentWagerSeat, type WagerAgeRecord, type WagerSetup } from '../src/sim/wagerMilestoneData';
import type { Sample } from './wagerCalibrationAnalysis';

export interface Manifest {
  policy: { name: string; settings?: PersonaOverride };
  trainingSeeds: number[];
  heldOutSeeds: number[];
  boards: { sizeName: string; seatCount: number }[];
  leaders: LeaderId[];
  turnLimit: number;
  stopAfterWagers?: boolean;
}
export type Strategy = 'measure' | 'natural' | 'low' | 'middle';
export interface CalibrationProgress {
  turn: number;
  age: number;
  ageVOpened: number | null;
  cities: number;
  elapsedMs: number;
}

/** Count qualified wager rewards separately from other grants and the seven-bead cap. */
export function wagerRewards(ages: readonly WagerAgeRecord[], playerId: number): number {
  return ages.reduce((total, age) => total + (age.seats.find(seat => seat.playerId === playerId)?.reached ?? [])
    .reduce((sum, entry) => sum + (age.age === 1 ? 1 : entry.mark + 1), 0), 0);
}

export function play(manifest: Manifest, seed: number, board: Manifest['boards'][number], strategy: Strategy, setup: WagerSetup,
  onProgress?: (progress: CalibrationProgress) => void, onFinish?: (game: Game) => void) {
  const started = performance.now();
  const offset = ((seed % manifest.leaders.length) + manifest.leaders.length) % manifest.leaders.length;
  const players = Array.from({ length: board.seatCount }, (_, n) => {
    const id = manifest.leaders[(n + offset) % manifest.leaders.length]!;
    const leader = leaderDef(id);
    return { leader: id, name: leader.name, persona: leader.persona, color: leader.colors.primary, isHuman: false };
  });
  const game = createGame({ seed, sizeName: board.sizeName, players, barbarians: true, independents: true, wagerSetup: setup, mapgenOverrides: NEW_WORLD });
  const state = game.state;
  const immediate = new Set<string>();
  const warnings: string[] = [];
  const beadCounts = () => realPlayers(state).map(player => ({
    playerId: player.id, beads: player.beads.length,
    wagerBeads: player.beads.filter(bead => isWagerBeadId(bead.id)).length,
    qualifiedWagerBeads: wagerRewards(state.wagerBook!.ages, player.id),
  }));
  let ageIVBeads: ReturnType<typeof beadCounts> | null = null;
  const observed: { ageV: { turn: number; seats: (ReturnType<typeof beadCounts>[number] & {
    leader: string; cities: number; rates: ReturnType<typeof readEmpireRates>;
  })[] } | null } = { ageV: null };
  const observe = () => {
    if (!ageIVBeads && state.wagerBook!.ages.some(age => age.age === 4 && age.closed !== undefined)) ageIVBeads = beadCounts();
    if (!observed.ageV && greatWorkOpen(state)) observed.ageV = { turn: state.turn, seats: beadCounts().map(count => ({
      ...count, leader: players[count.playerId]!.leader,
      cities: state.cities.filter(city => city.ownerId === count.playerId).length,
      rates: readEmpireRates(state, count.playerId),
    })) };
  };
  let victoryClosedAge: number | undefined;
  const fixed = strategy === 'low' ? 0 : strategy === 'middle' ? 1 : null;
  try {
    if (manifest.policy.settings) {
      for (const player of realPlayers(state)) setAiTuning(manifest.policy.settings, { playerId: player.id, afterPersona: true });
    }
    while (state.winnerId === null && state.turn <= manifest.turnLimit) {
      const before = state.turn;
      const agesBeforeTurn = state.wagerBook!.ages;
      const previousAge = agesBeforeTurn[agesBeforeTurn.length - 1]!;
      const alreadyClosed = previousAge.closed !== undefined;
      driveBots(game, {
        ...(fixed === null ? {} : { decide: ((board, id, sitting) => {
          const cmd = nextBotCommand(board, id, sitting);
          if (cmd?.type !== 'chooseWager') return cmd;
          const offer = milestoneOffer(board, id)!;
          const ranked = appraiseMilestoneWagers(board, id, aiConfigFor(board.players[id]?.persona, id).wager, offer);
          // A wager is a choice of track since 2026-12-15, so a fixed mark picks nothing.
          const pick = ranked[0]!;
          return { ...cmd, age: offer.age, index: pick.index };
        }) satisfies typeof nextBotCommand }),
        warn: (message) => warnings.push(message),
        report: (cmd) => {
          if (cmd.type === 'chooseWager' && currentWagerSeat(state, cmd.playerId)?.reached.length) {
            immediate.add(String(cmd.age) + '/' + cmd.playerId);
          }
          observe();
        },
      });
      observe();
      onProgress?.({ turn: state.turn, age: currentWorldAge(state), ageVOpened: observed.ageV?.turn ?? null,
        cities: state.cities.length, elapsedMs: performance.now() - started });
      if (state.winnerId !== null) {
        const ages = state.wagerBook!.ages;
        const finalAge = ages[ages.length - 1]!;
        if (finalAge.closed !== undefined && (finalAge.age !== previousAge.age || !alreadyClosed)) victoryClosedAge = finalAge.age;
      }
      if (state.turn === before && state.winnerId === null) throw Error('The bot game stalled on turn ' + before);
      if (manifest.stopAfterWagers && (ageIVBeads || observed.ageV)) break;
    }
  } finally { clearSeatTuning(); }
  if (warnings.length) throw Error('Bot warnings in seed ' + seed + ': ' + warnings.join('; '));
  const ages = state.wagerBook!.ages;
  const samples: Sample[] = ages.flatMap((age) => age.seats.map((seat) => ({
    seed, ...board, age: age.age, opened: age.opened, closed: age.closed ?? null, seat: seat.playerId,
    ending: age.closed === undefined ? 'turn limit' : age.age === victoryClosedAge ? 'victory' : 'age',
    opening: seat.opening, closing: seat.closing ?? null,
  })));
  const ageIV = ages.find((age) => age.age === 4);
  const seats = realPlayers(state).map((player) => {
    const picks = ages.map((age) => {
      const seat = age.seats.find((s) => s.playerId === player.id)!;
      return { age: age.age, dealt: age.dealt, pick: seat.pick ?? null, reached: seat.reached,
        paidAtPick: immediate.has(age.age + '/' + player.id) };
    });
    const doorTurn = player.beads[BEAD_RULES.threshold - 1]?.turn ?? null;
    const ageIVEnd = ageIV?.closed ?? state.turn;
    const atClose = ageIVBeads?.find(seat => seat.playerId === player.id);
    const wagerBeads = atClose?.wagerBeads ?? player.beads.filter(bead => isWagerBeadId(bead.id)).length;
    const qualifiedWagerBeads = atClose?.qualifiedWagerBeads ?? wagerRewards(ages, player.id);
    return { playerId: player.id, leader: players[player.id]!.leader, eliminated: player.eliminated,
      score: foldScore(explainScore(state, player.id)), won: player.id === state.winnerId,
      beads: player.beads.length, doorTurn,
      enteredAgeIV: !!ageIV, finishedAgeIV: ageIV?.closed !== undefined,
      atDoorDuringAgeIV: !!ageIV && (atClose ? atClose.beads >= BEAD_RULES.threshold : doorTurn !== null && doorTurn <= ageIVEnd),
      wagerBeads, qualifiedWagerBeads,
      wagerDoorDuringAgeIV: !!ageIV && wagerBeads >= BEAD_RULES.threshold,
      qualifiedWagerDoorDuringAgeIV: !!ageIV && qualifiedWagerBeads >= BEAD_RULES.threshold, picks };
  });
  onFinish?.(game);
  return { strategy, seed, ...board, winner: state.winnerId, finalTurn: state.turn, samples, seats,
    ageV: observed.ageV, events: state.greatWorkEvents ?? [], elapsedMs: performance.now() - started };
}


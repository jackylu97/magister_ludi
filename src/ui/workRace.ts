import { greatWorkProgress } from '../sim/greatWork';
import { GREAT_WORK, type Projection } from '../sim/greatWorkData';
import { seatName } from '../sim/leaderData';
import { cityById, realPlayers, type GameState } from '../sim/state';
import { isVisibleTo } from '../sim/visibility';
import type { NotificationEntry } from './notifications';

export function projectionCity(state: GameState, viewer: number, owner: number, projection: Projection) {
  const city = cityById(state, projection.cityId);
  if (!city || city.ownerId !== owner) return undefined;
  if (owner === viewer || (state.players[viewer].metSeats.includes(owner) &&
    isVisibleTo(state, viewer, city.col, city.row))) return city.name;
  return undefined;
}

export interface WorkNotice {
  owner: number;
  name: string;
  stage: number;
  deadline?: number;
  headline: string;
  detail: string;
}

export function workEntry(turn: number, notice: WorkNotice): NotificationEntry {
  return {
    turn, text: `Great Work · ${notice.headline}. ${notice.detail}`, news: notice.name,
    mark: 'bead', action: { kind: 'openWorkRace' },
  };
}

// A stage is earned at the points threshold. The simulation's stageComplete
// event is later, when the player takes the boon. Read the settled board at
// each handover so purchases, card payouts and production all count once.
function snapshot(state: GameState) {
  return realPlayers(state).map(({ id }) => {
    const { stages, projection } = greatWorkProgress(state, id);
    return { id, stages, projection };
  });
}

export function createWorkRace(state: GameState) {
  // Immutable readings per viewer. In hot-seat each human gets the news on
  // taking the keyboard, even if someone else has already dismissed theirs.
  const baseline = snapshot(state);
  const previous = new Map<number, typeof baseline>();
  return (state: GameState, viewer: number): WorkNotice[] => {
    const player = state.players[viewer];
    if (!player?.isHuman || player.eliminated || state.winnerId !== null) return [];
    const before = previous.get(viewer) ?? baseline;
    const now = snapshot(state);
    previous.set(viewer, now);
    const notices: WorkNotice[] = [];
    const total = GREAT_WORK.stages.length;
    for (const { id, stages, projection } of now) {
      if (id === viewer || state.players[id].eliminated) continue;
      const old = before.find(row => row.id === id);
      const name = player.metSeats.includes(id) ? seatName(state, id) : 'An unknown rival';
      if (stages > (old?.stages ?? 0)) {
        const first = (old?.stages ?? 0) + 1;
        const what = first === stages ? GREAT_WORK.stages[stages - 1] : `stages ${first}–${stages}`;
        const detail = stages === total
          ? 'All stages of the Great Work are complete. Projection comes next.'
          : `Stage ${stages} of ${total}. ${GREAT_WORK.stages[stages]} comes next.`;
        notices.push({ owner: id, name, stage: stages, headline: `${name} completed ${what}`, detail });
      }
      if (projection && (projection.startedTurn !== old?.projection?.startedTurn ||
          projection.cityId !== old?.projection?.cityId)) {
        const city = projectionCity(state, viewer, id, projection);
        const detail = `Capture ${city ?? 'the defended city'} before turn ${projection.endsTurn}.`;
        notices.push({ owner: id, name, stage: stages, deadline: projection.endsTurn,
          headline: `${name} began Projection`, detail });
      }
    }
    return notices;
  };
}

// Keep every entry in the Chronicle. A countdown supersedes its owner's
// completed stage on the map, where both would arrive in the same turn.
export function workHeadlines(state: GameState, entries: WorkNotice[]) {
  const urgent = entries.filter(e => e.deadline !== undefined)
    .sort((a, b) => a.deadline! - b.deadline!);
  // A player may capture the indicated city while the dispatch is open.
  const current = urgent.filter(e => state.players[e.owner].work?.projection?.endsTurn === e.deadline);
  return [...current, ...entries.filter(e => !urgent.some(p => p.owner === e.owner))];
}

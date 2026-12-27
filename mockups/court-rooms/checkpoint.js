import { isBuildingId } from '../../src/sim/buildingData';
import { isProjectId } from '../../src/sim/projectData';

// The Six Courts recording has numbered seats. Keep each portrait across
// the hall, score preview and turn history without modifying the simulation.
export const courtLeaders = ['cleopatra', 'cyrusTheGreat', 'pachacuti', 'lorenzoDeMedici', 'mansaMusa', 'joan'];

const games = {
  six: ['./recordings/six.json.gz', 81],
  coast: ['./recordings/coast.json.gz', 51],
};

// Decode the recording once for studies that compare several turns.
export async function recordedTurns(key) {
  const [url] = games[key];
  const response = await fetch(url);
  if (!response.ok) throw new Error('Missing recorded game');
  const bytes = await response.arrayBuffer();
  const stream = new Blob([bytes]).stream();
  const data = await new Response(
    new Uint8Array(bytes)[0] === 31 ? stream.pipeThrough(new DecompressionStream('gzip')) : stream,
  ).json();
  return new Map(data.positions.map(({ turn, snapshot }) => [turn, snapshot]));
}

export async function checkpoint(key, turn = games[key][1]) {
  return (await recordedTurns(key)).get(turn);
}

// The rooms use frozen, private scene data from the last pre-Doctrine game.
// Only these local illustrations use this format. No commands or saves are imported.
export function restoreRoom(snapshot) {
  const state = JSON.parse(snapshot);
  if (state?.schemaVersion !== 280 || !Array.isArray(state.players)) throw new Error('Unknown court scene');
  // The tutorial's Council example predates alliances.
  state.pacts ??= [];
  // The recording includes retired buildings and projects. Keep the previews'
  // yield calculations on entries that still have definitions.
  for (const city of state.cities) {
    city.buildings = city.buildings.filter(isBuildingId);
    city.queue = city.queue.filter(
      item => (item.kind !== 'building' || isBuildingId(item.id)) && (item.kind !== 'project' || isProjectId(item.id)),
    );
  }
  return state;
}

// Deferred board studies share one copy of the numbered Six Courts snapshots.
let recording;
export function recordedPage(root, mount) {
  let page;
  const loading = document.createElement('p');
  loading.className = 'cp-wait';
  loading.setAttribute('role', 'status');
  root.append(loading);
  return {
    async show() {
      if (!page) {
        loading.textContent = 'Opening the records…';
        try {
          recording ??= recordedTurns('six');
          const turns = await recording;
          if (root.hidden) return;
          page ??= mount(turns);
          loading.remove();
        } catch (error) {
          recording = undefined;
          console.error(error);
          loading.textContent = 'Could not open the Six Courts recording.';
          return;
        }
      }
      page.show();
    },
    hide: () => page?.hide(),
    render: (...args) => page?.render(...args),
    isStill: () => page?.isStill?.() ?? true,
  };
}

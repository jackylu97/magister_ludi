import { APPROVED_WORK_IDS, type ApprovedWorkId, workGalleryPreviews } from '../render3d/approvedWorkCatalog';
import { IMPROVEMENT_IDS } from '../sim/improvementData';
import { createMap, tileIndex } from '../sim/map';
import { newGame } from '../sim/state';
import { computeFreshwater, setRiverEdge } from '../sim/water';
import { resetVisibility, VISIBLE } from '../sim/visibility';

export const APPROVED_WORK_VIEWS = {
  qanat: { col: 12, row: 3, label: 'Qanat', note: 'A chain of wells follows the underground channel.' },
  townKeep: { col: 12, row: 6, label: 'Town Keep', note: 'A walled keep watches over the fields.' },
  outpost: { col: 15, row: 6, label: 'Outpost', note: 'A small watch post guards the frontier.' },
  millPond: { col: 15, row: 12, label: 'Mill Pond', note: 'A wooden wheel dips into the pool below the millhouse.' },
  waystation: { col: 15, row: 3, label: 'Waystation', note: 'A loaded horse waits across the road from the stable.' },
  polder: { col: 12, row: 9, label: 'Polder', note: 'Low dykes enclose reclaimed ground.' },
  physicGarden: { col: 12, row: 12, label: 'Physic Garden', note: 'Paths divide beds of medicinal herbs.' },
  smelter: { col: 3, row: 12, label: 'Smelter', note: 'Two clay furnaces stand beside the ore and fuel.' },
  stoneCircle: { col: 6, row: 12, label: 'Stone Circle', note: 'An entrance in the ring leads to a low offering stone.' },
  cliffMonastery: { col: 9, row: 12, label: 'Cliff Monastery', note: 'Stone steps lead up to two buildings on a rock ledge.' },
  nazcaLines: { col: 3, row: 3, label: 'Nazca Lines', note: 'White lines bordered by dark gravel trace the hummingbird across the sand.' },
  stepwell: { col: 6, row: 3, label: 'Stepwell', note: 'Sandstone stairs descend to a pool below the colonnade.' },
  inuksuk: { col: 9, row: 3, label: 'Inuksuk', note: 'Two stone stacks support the broad upper slab.' },
  totemPole: { col: 3, row: 6, label: 'Totem Pole', note: 'Carved cedar and painted wings stand in a forest clearing.' },
  hillfort: { col: 6, row: 6, label: 'Hillfort', note: 'The earth banks follow the hillside beneath the palisade.' },
  baray: { col: 9, row: 6, label: 'Baray', note: 'The double sluice faces the river.' },
  wildOrchard: { col: 3, row: 9, label: 'Orchard', note: 'Three fruit trees surround a picking ladder and two baskets.' },
  paradiseGarden: { col: 6, row: 9, label: 'Paradise Garden', note: 'Water channels meet at the fountain between four planted beds.' },
  fishTraps: { col: 9, row: 9, label: 'Fish Weir', note: 'Willow fences lead into a reed basket at sea level.' },
} satisfies Record<ApprovedWorkId, { col: number; row: number; label: string; note: string }>;

export function createApprovedWorksFixture() {
  const state = newGame({ seed: 19, sizeName: 'duel', players: [
    { name: 'Model review', leader: 'cyrusTheGreat', color: '#984d36', isHuman: true },
  ] });
  state.map = createMap({ width: 20, height: 16, terrain: 'grassland' });
  state.units = []; state.cities = []; state.camps = []; state.nextEntityId = 1;
  state.tileOwner = Array(state.map.tiles.length).fill(null);
  state.citySightings = state.players.map(() => []);
  resetVisibility(state);
  state.visibility[0]!.fill(VISIBLE);
  for (const t of state.map.tiles) {
    t.moisture = .55;
    if (t.row >= 11) { if (t.row === 13 && t.col === 9) t.terrain = 'mountain'; }
    else if (t.row <= 4) t.terrain = t.col < 8 || t.col > 10 ? 'desert' : 'snow';
    else if (t.row >= 8 && t.col >= 8) t.terrain = t.col > 13 ? 'ocean' : 'coast';
    else if (t.col <= 4) t.feature = 'forest';
    else if (t.row === 6 && t.col <= 7) t.hills = true;
  }
  const previews = new Map<number, ApprovedWorkId>();
  for (const id of APPROVED_WORK_IDS) {
    const { col, row } = APPROVED_WORK_VIEWS[id];
    const cell = tileIndex(state.map, col, row), tile = state.map.tiles[cell]!;
    const live = IMPROVEMENT_IDS.find(rowId => rowId === id);
    if (live) tile.improvement = live;
    else previews.set(cell, id);
  }
  setRiverEdge(state.map, state.map.tiles[tileIndex(state.map, 9, 6)]!, 0);
  setRiverEdge(state.map, state.map.tiles[tileIndex(state.map, 6, 9)]!, 4);
  const pond = APPROVED_WORK_VIEWS.millPond, station = APPROVED_WORK_VIEWS.waystation;
  setRiverEdge(state.map, state.map.tiles[tileIndex(state.map, pond.col, pond.row)]!, 5);
  for (let col = station.col - 1; col <= station.col + 1; col++) {
    state.map.tiles[tileIndex(state.map, col, station.row)]!.road = 0;
  }
  computeFreshwater(state.map);
  workGalleryPreviews.set(state.map, previews);
  return state;
}

import type { CitizenReading, MapView } from './mapView';
import { TILE_YIELD_KEYS } from '../sim/terrainData';
import { yieldMarkNode } from './yieldMark';

/** One number per yield, independent of the angle of the ground. The lens
 * supplies the actual visible, assignable tiles, including transfer targets. */
export function makeCitizenLabels(container: HTMLElement, view: MapView) {
  const layer = document.createElement('div');
  layer.className = 'assignment-map';
  layer.setAttribute('aria-hidden', 'true');
  container.append(layer);
  let previous: readonly CitizenReading[] | undefined;
  let revision: number | undefined;
  let nodes: HTMLElement[] = [];

  function label({ kind, values }: CitizenReading) {
    const node = document.createElement('span');
    node.className = 'assignment-tile is-' + kind;
    const types = TILE_YIELD_KEYS.filter((key) => values[key] > 0);
    node.style.setProperty('--columns', String(types.length === 4 ? 2 : Math.min(types.length || 1, 3)));
    for (const type of types) {
      const pair = document.createElement('span');
      pair.className = 'is-' + type;
      pair.append(yieldMarkNode(type), String(values[type]));
      node.append(pair);
    }
    if (!types.length) node.textContent = '0';
    return node;
  }

  function reposition() {
    const tiles = view.citizenReadings;
    if (!tiles || !view.projectCell) return;
    if (previous !== tiles) {
      previous = tiles;
      nodes = tiles.map(label);
      layer.replaceChildren(...nodes);
    } else if (revision !== undefined && revision === view.cityBannerProjectionRevision) return;
    revision = view.cityBannerProjectionRevision;
    if (!tiles.length) return;
    const camera = view.cityBannerView;
    const spacing = camera ? (Math.sqrt(3) * camera.screenHeight) / (camera.radius * 2) : 88;
    layer.style.setProperty('--readout-size', Math.min(13, Math.max(9, spacing / 7.2)) + 'px');
    // Below the minimum type size, scale each whole mark to fit inside the hex.
    const scale = Math.min(1, spacing / 74);
    tiles.forEach(({ col, row }, i) => {
      const point = view.projectCell!(col, row);
      const node = nodes[i]!;
      node.hidden = !point?.onScreen;
      if (point?.onScreen) {
        node.style.transform =
          'translate(' +
          Math.round(point.x) +
          'px,' +
          Math.round(point.y) +
          'px) translate(-50%, -50%) scale(' +
          scale +
          ')';
      }
    });
  }
  return { reposition, dispose: () => layer.remove() };
}

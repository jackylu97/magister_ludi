import { newGame } from '../../src/sim/state';

// The largest sheets take long enough to draw that typing a seed must be independent.
self.onmessage = ({ data: config }) => {
  try {
    const { map, units } = newGame(config);
    const starts = config.players.map((_, i) => units.find((u) => u.ownerId === i && u.type === 'settler'));
    self.postMessage({ map, starts });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};

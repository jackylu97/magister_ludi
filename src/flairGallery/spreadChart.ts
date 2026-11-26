/**
 * The Faith sheet's Spread chart (`src/ui/spreadTab.ts`) on the gallery's
 * table: the world fixture's two courts, each with a religion, their towns as
 * rings with a star, the lines of pressure between them, and the side with the
 * rail of religious units. The chart zooms and pans as it does in the game.
 *
 * A switch holds the prophet, so the towns the call would reach are lit and
 * the rest dimmed, as in the game.
 */

import { foundCityAt } from '../sim/cities';
import { getTileAt, tileIndex } from '../sim/map';
import { foundReligion } from '../sim/religion';
import type { BeliefId } from '../sim/religionData';
import { bumpRevision, playerById } from '../sim/state';
import { VISIBLE } from '../sim/visibility';
import '../ui/ritesTab.css';
import {
  createSpreadChart,
  drawSpreadSide,
  freshSpreadView,
  spreadGates,
  spreadScene,
  spreadWorld,
} from '../ui/spreadTab';
import { createWorldFixture } from './worldFixture';
import { checkbox, controls, element } from './sheet';

export function drawSpreadChart(into: HTMLElement): void {
  const state = createWorldFixture();
  // A second town for each court, and a religion for each, seated on its first town.
  const westNorth = foundCityAt(state, 0, getTileAt(state.map, 4, 10)!);
  const eastSouth = foundCityAt(state, 1, getTileAt(state.map, 14, 11)!);
  westNorth.population = 3;
  eastSouth.population = 2;
  for (const [seat, god] of [
    [0, 'keeperOfTheHearth'],
    [1, 'sacredFire'],
  ] as const) {
    const player = playerById(state, seat)!;
    player.pantheon.beliefs.push(god as BeliefId);
    const religion = foundReligion(state, player);
    const home = state.cities.find((city) => city.ownerId === seat)!;
    getTileAt(state.map, home.col, home.row)!.improvement = 'holySite';
    state.tileOwner[tileIndex(state.map, home.col, home.row)] = home.id;
    religion.holySite = { col: home.col, row: home.row };
    home.followers = { [religion.id]: home.population };
  }
  // Founding a town looks again at what each court sees; the fixture shows the whole table.
  state.visibility.forEach((levels) => levels.fill(VISIBLE));
  playerById(state, 0)!.faithPool = 400;
  bumpRevision(state);

  const frame = element('div', 'flair-spread-chart');
  frame.style.position = 'relative';
  frame.style.height = '440px';
  frame.style.maxWidth = '980px';
  frame.style.background = 'var(--lampblack)';
  // The dark table's inks, as the Faith sheet's frame sets them (`ritesTab.css`).
  const inks: Record<string, string> = {
    '--u': '1px',
    '--fg': 'rgba(247, 242, 225, 0.92)',
    '--fg2': 'rgba(247, 242, 225, 0.6)',
    '--rt-paper': 'radial-gradient(120% 90% at 30% 15%, #fcf7e7, #f8f1dc 55%, #efe4c6)',
    '--rt-throw': '#0e0c10',
    '--rt-night': '#1e1b22',
    '--rt-size-title': 'calc(var(--size-heading) * 1.125 * 1.125)',
  };
  for (const [name, value] of Object.entries(inks)) frame.style.setProperty(name, value);
  const sheetNode = element('div');
  sheetNode.style.height = '100%';
  frame.append(sheetNode);
  into.append(frame);

  const chart = createSpreadChart({ town: () => undefined });
  const world = spreadWorld(state, 0);
  const gates = spreadGates(state, 0);
  const tab = element('section', 'sp-tab');
  tab.style.setProperty('--sp-own', world.towns.find((town) => town.mine)?.ring ?? 'gold');
  sheetNode.append(tab);
  chart.setWorld(state, world);
  let side: HTMLElement | null = null;
  const paint = (held: boolean): void => {
    const view = { ...freshSpreadView(), held: held ? ('prophet' as const) : null };
    const scene = spreadScene(state, 0, world, view, gates);
    chart.setScene(world, scene, view);
    const next = drawSpreadSide(world, scene, view, { pick: () => undefined, callHere: () => undefined, filter: () => undefined });
    if (side === null) tab.append(chart.root, next);
    else side.replaceWith(next);
    side = next;
    chart.place();
  };
  const bar = controls(into);
  checkbox(bar, 'prophet held', false, paint);
  paint(false);
}

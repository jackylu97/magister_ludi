/**
 * The Caravans chart (`src/ui/caravanChart.ts`) on the gallery's table: the
 * world fixture's two courts, with the west court's chart only half explored,
 * a running route laid and still paving, and the west court's town chosen as
 * the origin. The chart zooms and pans as it does in the game, and a choice
 * moves the view to it.
 *
 * A switch shows the chart at rest and with an origin chosen, so the two
 * states the user reviewed can be compared side by side with the game's look.
 */

import { HIDDEN } from '../sim/visibility';
import { tileIndex } from '../sim/map';
import { type ChartLine, type ChartTownState, chartTowns, createCaravanChart } from '../ui/caravanChart';
import '../ui/tradeScreen.css';
import { createWorldFixture } from './worldFixture';
import { checkbox, controls, element } from './sheet';

/** The default view: every town the west court can name. */
function towns0(state: ReturnType<typeof createWorldFixture>): { col: number; row: number }[] {
  return chartTowns(state, 0).map((town) => ({ col: town.col, row: town.row }));
}

export function drawCaravanChart(into: HTMLElement): void {
  const state = createWorldFixture();
  // The west court has explored the land west of the coast and no further.
  const grid = state.visibility[0]!;
  for (const tile of state.map.tiles) {
    if (tile.col > 16 || tile.row < 2 || tile.row > 13) grid[tileIndex(state.map, tile.col, tile.row)] = HIDDEN;
  }
  const frame = element('div', 'flair-caravan-chart');
  frame.style.position = 'relative';
  frame.style.height = '380px';
  frame.style.maxWidth = '760px';
  const chart = createCaravanChart({ onTown: () => undefined });
  chart.root.style.position = 'absolute';
  chart.root.style.inset = '0';
  frame.append(chart.root);
  into.append(frame);
  chart.setHome(towns0(state));
  chart.setWorld({ state, seat: 0 });

  const towns = chartTowns(state, 0);
  const west = towns.find((town) => town.mine)!;
  const east = towns.find((town) => !town.mine)!;
  const road = (from: number, to: number): { col: number; row: number }[] => {
    const cells: { col: number; row: number }[] = [];
    for (let col = from; col <= to; col += 1) cells.push({ col, row: 7 });
    return cells;
  };
  const running: ChartLine[] = [
    { cells: road(west.col, 9), kind: 'laid' },
    { cells: road(9, east.col), kind: 'paving' },
  ];
  const paint = (origin: boolean): void => {
    const shown = new Map<number, ChartTownState>();
    shown.set(west.id, { origin, named: true, focusable: true, say: `${west.name}, your town` });
    shown.set(east.id, {
      lit: origin,
      rank: origin ? 1 : undefined,
      named: origin,
      focusable: origin,
      say: `${east.name}, a foreign town`,
    });
    chart.setScene({
      lines: origin
        ? [...running, { cells: [{ col: west.col, row: west.row }, { col: east.col, row: east.row }], kind: 'spoke' }]
        : running,
      towns: shown,
      note: origin ? '1 town in reach · 0 out of reach' : null,
      focused: origin,
      subject: 'send',
    });
    chart.frame(origin ? [west, east] : [west], true);
  };
  const bar = controls(into);
  checkbox(bar, 'origin chosen', false, paint);
  paint(false);
}

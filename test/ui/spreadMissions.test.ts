/**
 * Missions on the Faith sheet's Spread chart (`src/ui/spreadTab.ts`; the
 * ruling of 2026-11-27, part A: "Missions show on the Spread chart").
 *
 * `explainPressureBySource` gives a mission's part no source town
 * (`fromCityId: null`) and the mission's hex in `from`. The chart draws each
 * mission the seat knows of (its hex on explored ground) as a small cross in
 * its religion's colour, with its own lines to the towns it presses, as thick
 * as a town's line of the same pressure. A hover on it prints one short line.
 *
 * Also asked here: the line hover's parts name a road and a capital in the
 * rule's own words, with a road's quarter kept.
 *
 * The world is `faithTabsWorld` (`faithTabHelpers.ts`).
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { getTileAt, raiseImprovement, tileIndex } from '../../src/sim/map';
import { CAPITAL_LINE, MISSION_LINE, ROAD_LINE, explainPressureBySource, missionStrength } from '../../src/sim/religion';
import { RULES } from '../../src/sim/rulesData';
import { type GameState, bumpRevision } from '../../src/sim/state';
import { EXPLORED, HIDDEN } from '../../src/sim/visibility';
import { chartPoint } from '../../src/ui/caravanChart';
import { religionInk } from '../../src/ui/faithWorld';
import {
  MISSION_MARK_SIZE,
  SPREAD_WORDS,
  createSpreadChart,
  drawMissionMark,
  drawTownMark,
  lineWidth,
  partWords,
  spreadWorld,
} from '../../src/ui/spreadTab';
import { signedPressure } from '../../src/ui/figures';
import { type FakeNode, byClass, faithTabsWorld, installFakeDocument } from './faithTabHelpers';
import { sourceOf } from './faithHelpers';

const R = RULES.religion;
/** The mission's hex: on land no empire owns, in reach of every town of the world. */
const HEX = { col: 12, row: 2 };
const KEY = `mission:${HEX.col},${HEX.row}`;

function see(state: GameState, col: number, row: number, level: number): void {
  state.visibility[0]![tileIndex(state.map, col, row)] = level as never;
}

/** Seat 1's religion raises a mission at `HEX`, on ground seat 0 has explored. */
function withMission() {
  const made = faithTabsWorld();
  const { state, theirs } = made;
  expect(state.tileOwner[tileIndex(state.map, HEX.col, HEX.row)]).toBeNull();
  raiseImprovement(getTileAt(state.map, HEX.col, HEX.row)!, 'mission', state.turn, theirs.id);
  see(state, HEX.col, HEX.row, EXPLORED);
  bumpRevision(state);
  return made;
}

describe('a mission on the chart', () => {
  it('is its own mark at its hex, in its religion’s colour, with one short line for the hover', () => {
    const { state, theirs } = withMission();
    const world = spreadWorld(state, 0);
    expect(world.missions).toHaveLength(1);
    const mission = world.missions[0]!;
    const at = chartPoint(state.map.width, world.seam, HEX.col, HEX.row);
    expect(mission).toEqual({
      key: KEY,
      col: HEX.col,
      row: HEX.row,
      x: at.x,
      y: at.y,
      religion: theirs.id,
      ink: religionInk(state, theirs),
      label: `${theirs.name} · ${SPREAD_WORDS.mission}`,
    });
  });

  it('draws a line to each town it presses, its parts the mission’s, and as thick as a town’s line of that much', () => {
    const { state, theirs } = withMission();
    const world = spreadWorld(state, 0);
    const lines = world.lines.filter((line) => line.mission === KEY);
    expect(lines.length).toBeGreaterThan(0);
    const each = missionStrength(state, theirs);
    for (const line of lines) {
      expect(line.from).toBeNull();
      expect(line.religion).toBe(theirs.id);
      expect(line.parts).toEqual([{ source: MISSION_LINE, amount: each }]);
      expect(line.total).toBe(each);
      expect(line.key).toBe(`${KEY}>${line.to}:${theirs.id}`);
    }
    // Exactly the towns on the chart that the walk says it presses.
    const pressed = world.towns
      .filter((town) => {
        const city = state.cities.find((one) => one.id === town.id)!;
        return explainPressureBySource(state, city).some((part) => part.source === MISSION_LINE && part.religion === theirs.id);
      })
      .map((town) => town.id)
      .sort();
    expect(lines.map((line) => line.to).sort()).toEqual(pressed);
    // A mission's line is drawn by the town lines' own rule for thickness.
    const chart = buildChart(state);
    const svg = byClass(chart, 'sp-svg')[0]! as unknown as { innerHTML: string };
    expect(svg.innerHTML).toContain(`stroke-width:${lineWidth(each)}px`);
    expect((svg.innerHTML.match(/class="sp-line"/g) ?? []).length).toBe(world.lines.length);
  });

  it('is named on the pressed town’s card as a mission, not as a town not seen', () => {
    const { state, theirs, uruk } = withMission();
    const row = spreadWorld(state, 0).pressure.get(uruk.id)!.find((one) => one.religion === theirs.id)!;
    expect(row.sources).toEqual([{ from: SPREAD_WORDS.aMission, words: `${MISSION_LINE} ${signedPressure(missionStrength(state, theirs))}` }]);
  });

  it('is not drawn on ground the seat has never explored, and its pressure is a mission not seen', () => {
    const { state, theirs, uruk } = withMission();
    see(state, HEX.col, HEX.row, HIDDEN);
    bumpRevision(state);
    const world = spreadWorld(state, 0);
    expect(world.missions).toEqual([]);
    expect(world.lines.some((line) => line.mission !== null)).toBe(false);
    const row = world.pressure.get(uruk.id)!.find((one) => one.religion === theirs.id)!;
    expect(row.sources.map((one) => one.from)).toEqual([SPREAD_WORDS.unseenMission]);
  });

  it('stays its own source when an empire’s borders grow over it: no line comes from that town for it', () => {
    const { state, theirs, lagash } = withMission();
    state.tileOwner[tileIndex(state.map, HEX.col, HEX.row)] = lagash.id;
    bumpRevision(state);
    const world = spreadWorld(state, 0);
    expect(world.missions.map((one) => one.key)).toEqual([KEY]);
    expect(world.lines.some((line) => line.mission === KEY)).toBe(true);
    expect(world.lines.some((line) => line.from === lagash.id && line.religion === theirs.id)).toBe(false);
  });

  it('rebuilds the chart when a mission goes up', () => {
    const { state } = faithTabsWorld();
    const before = spreadWorld(state, 0).key;
    const { state: after } = withMission();
    expect(spreadWorld(after, 0).key).not.toBe(before);
  });
});

describe('the drawing of a mission', () => {
  let undo: () => void = () => undefined;
  beforeEach(() => {
    undo = installFakeDocument();
  });
  afterEach(() => undo());

  it('is a small cross on a dark disc, unlike a town’s ring and star', () => {
    const { state, uruk } = withMission();
    const world = spreadWorld(state, 0);
    const mark = drawMissionMark(world.missions[0]!) as unknown as FakeNode;
    expect(mark.className).toBe('sp-mission');
    expect(mark.dataset.mission).toBe(KEY);
    expect(mark.attributes['aria-label']).toBe(world.missions[0]!.label);
    expect(mark.props['--ink']).toBe(world.missions[0]!.ink);
    expect(mark.props['--d']).toBe(String(MISSION_MARK_SIZE));
    expect(byClass(mark, 'sp-mission-cross')).toHaveLength(1);
    expect(byClass(mark, 'sp-star')).toHaveLength(0);
    expect(byClass(mark, 'sp-halo')).toHaveLength(0);
    // Smaller than the smallest town.
    const town = drawTownMark(world.towns.find((one) => one.id === uruk.id)!, () => undefined) as unknown as FakeNode;
    expect(Number(town.props['--d'])).toBeGreaterThan(MISSION_MARK_SIZE);
  });

  it('joins the chart beside the towns, and the hover reads its label', () => {
    const { state } = withMission();
    const chart = buildChart(state);
    const marks = byClass(chart, 'sp-mission');
    expect(marks.map((one) => one.dataset.mission)).toEqual([KEY]);
    const tab = sourceOf('spreadTab.ts');
    expect(tab).toContain("target?.closest?.('.sp-mission')");
    expect(tab).toContain('showTip(mission.label');
  });

  it('has a stylesheet rule of its own, and a place in the key', () => {
    const css = Object.values(
      import.meta.glob('../../src/ui/spreadTab.css', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>,
    )[0]!;
    expect(css).toContain('.sp-mission {');
    expect(css).toContain('.sp-mission-cross');
    expect(SPREAD_WORDS.keyMission).toBe('a mission');
  });
});

describe('the line hover’s parts', () => {
  it('prints a road’s part as “Road” with its quarter kept, and a capital’s as “Capital”', () => {
    const { state, uruk, eridu, lagash, ours } = faithTabsWorld();
    // A road from Uruk (the capital) to Eridu, which is past a town's reach of it.
    for (let row = uruk.row + 1; row < eridu.row; row++) getTileAt(state.map, uruk.col, row)!.road = 0;
    // Lagash, in a town's reach of Uruk, on ground seat 0 has explored.
    see(state, lagash.col, lagash.row, EXPLORED);
    bumpRevision(state);
    const world = spreadWorld(state, 0);
    const road = world.lines.find((line) => line.from === uruk.id && line.to === eridu.id && line.religion === ours.id)!;
    const quarter = (R.cityStrength * R.roadStrengthPercent) / 100;
    expect(road.parts).toContainEqual({ source: ROAD_LINE, amount: quarter });
    expect(partWords(road.parts)).toContain(`${ROAD_LINE} +${quarter}`);
    const capital = world.lines.find((line) => line.from === uruk.id && line.to === lagash.id && line.religion === ours.id)!;
    const twice = (R.cityStrength * R.capitalStrengthPercent) / 100;
    expect(capital.parts).toContainEqual({ source: CAPITAL_LINE, amount: twice });
    expect(partWords(capital.parts)).toContain(`${CAPITAL_LINE} +${twice}`);
    // The hover prints these words for the line under the pointer.
    expect(sourceOf('spreadTab.ts')).toContain('${partWords(line.parts)}${all}');
  });

  it('keeps a quarter of a point in the figure, and prints a whole one as before', () => {
    expect(signedPressure(0.5)).toBe('+0.5');
    expect(signedPressure(1.25)).toBe('+1.25');
    expect(signedPressure(6)).toBe('+6');
    expect(signedPressure(-1.5)).toBe('−1.5');
    expect(signedPressure(0)).toBe('0');
  });
});

/** Builds the chart for seat 0 in the stand-in document, and returns its root. */
function buildChart(state: GameState): FakeNode {
  const undoDoc = (globalThis as { document?: unknown }).document === undefined ? installFakeDocument() : null;
  try {
    const chart = createSpreadChart({ town: () => undefined });
    chart.setWorld(state, spreadWorld(state, 0));
    return chart.root as unknown as FakeNode;
  } finally {
    undoDoc?.();
  }
}

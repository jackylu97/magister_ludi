/**
 * Missions on the Faith sheet's Spread chart (`src/ui/spreadTab.ts`). Each
 * mission is a small cross in its religion's colour beside the town it stands
 * in. It presses only that town, so it draws no line.
 *
 * Also asked here: the line hover's parts name a road and a capital in the
 * rule's own words, with a road's quarter kept.
 *
 * The world is `faithTabsWorld` (`faithTabHelpers.ts`).
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { getTileAt, tileIndex } from '../../src/sim/map';
import { CAPITAL_LINE, MISSION_LINE, ROAD_LINE } from '../../src/sim/religion';
import { RULES } from '../../src/sim/rulesData';
import { type GameState, bumpRevision } from '../../src/sim/state';
import { EXPLORED } from '../../src/sim/visibility';
import { religionInk } from '../../src/ui/faithWorld';
import {
  MISSION_MARK_SIZE,
  SPREAD_WORDS,
  createSpreadChart,
  drawMissionMark,
  drawTownMark,
  partWords,
  spreadWorld,
} from '../../src/ui/spreadTab';
import { signedPressure } from '../../src/ui/figures';
import { type FakeNode, byClass, faithTabsWorld, installFakeDocument } from './faithTabHelpers';
import { sourceOf } from './faithHelpers';

const R = RULES.religion;

function see(state: GameState, col: number, row: number, level: number): void {
  state.visibility[0]![tileIndex(state.map, col, row)] = level as never;
}

/** Seat 1's religion has an open mission in Uruk, seat 0's capital. */
function withMission() {
  const made = faithTabsWorld();
  const { state, theirs, uruk } = made;
  uruk.missions = [{ by: 1, religion: theirs.id, opensTurn: state.turn }];
  bumpRevision(state);
  return { ...made, key: `mission:${uruk.id}:${theirs.id}` };
}

describe('a mission on the chart', () => {
  it('is its own mark beside its town, in its religion’s colour', () => {
    const { state, theirs, uruk, key } = withMission();
    const world = spreadWorld(state, 0);
    const at = world.towns.find((town) => town.id === uruk.id)!;
    expect(world.missions).toEqual([
      {
        key,
        town: uruk.id,
        slot: 0,
        ours: false,
        says: 'open',
        x: at.x,
        y: at.y,
        religion: theirs.id,
        ink: religionInk(state, theirs),
        label: `${theirs.name} · ${SPREAD_WORDS.mission}`,
      },
    ]);
  });

  it('says how long until it opens', () => {
    const { state, uruk } = withMission();
    uruk.missions![0]!.opensTurn = state.turn + 3;
    bumpRevision(state);
    expect(spreadWorld(state, 0).missions[0]!.label).toContain('opens in 3 turns');
  });

  it('is named on the town’s card, and draws no line', () => {
    const { state, theirs, uruk } = withMission();
    const world = spreadWorld(state, 0);
    const row = world.pressure.get(uruk.id)!.find((one) => one.religion === theirs.id)!;
    expect(row.sources).toContainEqual({
      from: SPREAD_WORDS.aMission,
      words: `${MISSION_LINE} ${signedPressure(R.missionStrength)}`,
    });
    expect(world.lines.some((line) => line.parts.some((part) => part.source === MISSION_LINE))).toBe(false);
  });

  it('rebuilds the chart when one is placed', () => {
    const before = spreadWorld(faithTabsWorld().state, 0).key;
    expect(spreadWorld(withMission().state, 0).key).not.toBe(before);
  });
});

describe('the drawing of a mission', () => {
  let undo: () => void = () => undefined;
  beforeEach(() => {
    undo = installFakeDocument();
  });
  afterEach(() => undo());

  it('is a small cross on a dark disc, unlike a town’s ring and star', () => {
    const { state, uruk, key } = withMission();
    const world = spreadWorld(state, 0);
    const mark = drawMissionMark(world.missions[0]!) as unknown as FakeNode;
    expect(mark.className).toBe('sp-mission');
    expect(mark.dataset.mission).toBe(key);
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
    const { state, key } = withMission();
    const chart = buildChart(state);
    const marks = byClass(chart, 'sp-mission');
    expect(marks.map((one) => one.dataset.mission)).toEqual([key]);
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
